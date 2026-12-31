// Thin UCI wrapper around Stockfish running as a WebAssembly web worker.
// Everything runs in the player's browser, so analysis costs nothing to serve.

export type Line = {
  multipv: number
  depth: number
  /** Centipawns from White's point of view; mates are collapsed to +/-100000. */
  score: number
  /** Signed mate distance from White's point of view, if the line is a forced mate. */
  mate?: number
  pv: string[]
}

export type SearchResult = { bestmove: string; lines: Line[] }

export type SearchOptions = {
  depth?: number
  movetime?: number
  multipv?: number
  /** Stockfish's own strength limiter, valid from 1320 to 3190. */
  elo?: number
}

export const MATE_SCORE = 100000

// The version suffix matters. Browsers that cached these files before the site
// sent cross-origin isolation headers hold copies without those headers, and a
// page that is isolated refuses to start a worker from such a copy. A new
// address makes every browser fetch the file again. Bump it if the headers change.
const LITE_URL = '/engine/stockfish-19-lite-single.js?v=2'
const FULL_URL = '/engine/stockfish-19.js?v=2'

export class Engine {
  private worker: Worker
  private onLine: ((line: string) => void) | null = null
  private chain: Promise<unknown>
  /** Resolves once the engine has loaded and accepted its options; rejects if it fails to load. */
  readonly ready: Promise<void>

  constructor(url = LITE_URL, setup: string[] = []) {
    this.worker = new Worker(url)
    this.worker.onmessage = (e: MessageEvent) => {
      if (typeof e.data !== 'string') return
      for (const line of e.data.split('\n')) this.onLine?.(line)
    }
    this.ready = new Promise<void>((resolve, reject) => {
      this.worker.onerror = (e) => reject(new Error(e.message || 'engine failed to load'))
      this.waitFor('uci', 'uciok')
        .then(() => {
          for (const cmd of setup) this.send(cmd)
          return this.waitFor('isready', 'readyok')
        })
        .then(resolve)
    })
    this.chain = this.ready.catch(() => undefined)
  }

  terminate() {
    this.worker.terminate()
  }

  private send(cmd: string) {
    this.worker.postMessage(cmd)
  }

  private waitFor(cmd: string, token: string) {
    return new Promise<void>((resolve) => {
      this.onLine = (line) => {
        if (line.startsWith(token)) {
          this.onLine = null
          resolve()
        }
      }
      this.send(cmd)
    })
  }

  /** Searches are queued, so callers never overlap on the single worker. */
  search(fen: string, opts: SearchOptions): Promise<SearchResult> {
    const run = () => this.runSearch(fen, opts)
    const p = this.chain.then(run, run)
    this.chain = p.catch(() => undefined)
    return p
  }

  /** Ask the current search to finish early; it still resolves with its best line so far. */
  stop() {
    this.send('stop')
  }

  private runSearch(fen: string, opts: SearchOptions) {
    return new Promise<SearchResult>((resolve) => {
      const whiteToMove = fen.split(' ')[1] !== 'b'
      const lines = new Map<number, Line>()

      this.onLine = (line) => {
        if (line.startsWith('info') && line.includes(' pv ')) {
          const parsed = parseInfo(line, whiteToMove)
          if (parsed) lines.set(parsed.multipv, parsed)
        } else if (line.startsWith('bestmove')) {
          this.onLine = null
          resolve({
            bestmove: line.split(' ')[1] ?? '',
            lines: [...lines.values()].sort((a, b) => a.multipv - b.multipv),
          })
        }
      }

      this.send(`setoption name MultiPV value ${opts.multipv ?? 1}`)
      if (opts.elo !== undefined) {
        this.send('setoption name UCI_LimitStrength value true')
        this.send(`setoption name UCI_Elo value ${Math.max(1320, Math.min(3190, Math.round(opts.elo)))}`)
      } else {
        this.send('setoption name UCI_LimitStrength value false')
      }
      this.send(`position fen ${fen}`)
      this.send(opts.movetime ? `go movetime ${opts.movetime}` : `go depth ${opts.depth ?? 12}`)
    })
  }
}

function parseInfo(line: string, whiteToMove: boolean): Line | null {
  const t = line.split(' ')
  const at = (key: string) => t.indexOf(key)
  const si = at('score')
  const pi = at('pv')
  if (si < 0 || pi < 0) return null
  const kind = t[si + 1]
  const raw = Number(t[si + 2])
  if (Number.isNaN(raw)) return null
  const sign = whiteToMove ? 1 : -1
  const mi = at('multipv')
  const di = at('depth')
  const base = {
    multipv: mi >= 0 ? Number(t[mi + 1]) : 1,
    depth: di >= 0 ? Number(t[di + 1]) : 0,
    pv: t.slice(pi + 1).filter(Boolean),
  }
  if (kind === 'mate') {
    const mate = raw * sign
    const side = raw > 0 ? sign : -sign
    return { ...base, mate, score: side * (MATE_SCORE - Math.abs(raw) * 100) }
  }
  return { ...base, score: raw * sign }
}

let shared: Engine | null = null
export function getEngine() {
  if (!shared) shared = new Engine()
  return shared
}

/** True when the browser allows threads, which the full-strength engine needs. */
export function maxEngineSupported() {
  return typeof crossOriginIsolated !== 'undefined' && crossOriginIsolated
}

let maxEngine: Promise<{ engine: Engine; label: string }> | null = null

/**
 * The strongest engine this browser can run: full-size Stockfish on several
 * threads with a large hash table. It is a download of about 95 MB, so it is
 * only loaded when asked for. Falls back to the small shared engine if the
 * browser cannot run threads or the big one fails to load.
 */
export function getMaxEngine() {
  if (!maxEngine) {
    const fallback = { engine: getEngine(), label: 'Stockfish 19 lite · 1 thread' }
    if (!maxEngineSupported()) {
      maxEngine = Promise.resolve(fallback)
    } else {
      const threads = Math.max(1, Math.min(12, (navigator.hardwareConcurrency || 2) - 1))
      const engine = new Engine(FULL_URL, [
        `setoption name Threads value ${threads}`,
        'setoption name Hash value 256',
      ])
      maxEngine = engine.ready.then(
        () => ({ engine, label: `Full Stockfish 19 · ${threads} threads` }),
        () => {
          engine.terminate()
          return fallback
        },
      )
    }
  }
  return maxEngine
}

/** Chance (0-100) that White wins from a centipawn score, using the Lichess curve. */
export function winPct(score: number) {
  const cp = Math.max(-2000, Math.min(2000, score))
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1)
}

export function formatScore(score: number, mate?: number) {
  if (mate !== undefined) return `${mate < 0 ? '-' : ''}M${Math.abs(mate)}`
  if (Math.abs(score) >= MATE_SCORE) return score > 0 ? '1-0' : '0-1'
  const v = score / 100
  return `${v > 0 ? '+' : ''}${v.toFixed(1)}`
}
