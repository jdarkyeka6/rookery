// Bot calibration harness. It runs in the browser against the dev server so it
// plays the exact code the site ships:
//
//   const cal = await import('/scripts/calibrate.ts')
//   cal.start(schedule, workers)   // then read cal.state
//
// Players are either a strength setting ("L:noise:random"), a real bot ("B:id")
// or Stockfish limited to a rating ("A:1500"), which is the fixed reference.
import { Chess } from 'chess.js'
import { Engine } from '/src/engine.ts'
import { BOTS, pickBotMove } from '/src/bots.ts'

const ANCHOR_MS = 150
const MAX_PLIES = 300
const GENERIC = { ...BOTS[0], id: 'generic', elo: 1 }

async function pick(player: string, fen: string, history: string[], engine: Engine): Promise<string> {
  const [kind, a, b] = player.split(':')
  if (kind === 'A') return (await engine.search(fen, { movetime: ANCHOR_MS, elo: Number(a) })).bestmove
  if (kind === 'B') return (await pickBotMove(fen, BOTS.find((x) => x.id === a)!, { engine, history })).move
  return (await pickBotMove(fen, GENERIC, { engine, strength: { noise: Number(a), random: Number(b) } })).move
}

/** Returns White's score: 1, 0.5 or 0. */
async function game(white: string, black: string, engine: Engine) {
  const chess = new Chess()
  let plies = 0
  while (!chess.isGameOver() && plies < MAX_PLIES) {
    const uci = await pick(chess.turn() === 'w' ? white : black, chess.fen(), chess.history(), engine)
    chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    plies++
  }
  state.plies += plies
  if (chess.isCheckmate()) return chess.turn() === 'w' ? 0 : 1
  return 0.5
}

export type Tally = { a: string; b: string; w: number; d: number; l: number }
export const state = {
  running: false,
  done: 0,
  total: 0,
  plies: 0,
  startedAt: 0,
  finishedAt: 0,
  results: {} as Record<string, Tally>,
}

/** schedule: [playerA, playerB, games]. Colours alternate. */
export function start(schedule: [string, string, number][], workers = 10) {
  const queue: { a: string; b: string; aWhite: boolean }[] = []
  for (const [a, b, n] of schedule) for (let i = 0; i < n; i++) queue.push({ a, b, aWhite: i % 2 === 0 })
  // Shuffle so partial results are spread across all pairings.
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[queue[i], queue[j]] = [queue[j], queue[i]]
  }
  Object.assign(state, { running: true, done: 0, total: queue.length, plies: 0, startedAt: Date.now(), finishedAt: 0, results: {} })
  let live = workers
  for (let w = 0; w < workers; w++) {
    const engine = new Engine()
    ;(async () => {
      for (let job = queue.pop(); job; job = queue.pop()) {
        const score = await game(job.aWhite ? job.a : job.b, job.aWhite ? job.b : job.a, engine)
        const forA = job.aWhite ? score : 1 - score
        const t = (state.results[`${job.a}|${job.b}`] ??= { a: job.a, b: job.b, w: 0, d: 0, l: 0 })
        if (forA === 1) t.w++
        else if (forA === 0) t.l++
        else t.d++
        state.done++
      }
      engine.terminate()
      if (--live === 0) Object.assign(state, { running: false, finishedAt: Date.now() })
    })()
  }
}

/**
 * Fits a rating to every player from the results, holding the "A:" players at
 * their nominal ratings. Plain maximum likelihood on the Elo curve, with a draw
 * counted as half a win.
 */
export function fit(tallies: Tally[]) {
  const names = [...new Set(tallies.flatMap((t) => [t.a, t.b]))]
  const fixed = (n: string) => n.startsWith('A:')
  const r: Record<string, number> = Object.fromEntries(names.map((n) => [n, fixed(n) ? Number(n.slice(2)) : 1000]))
  const expected = (x: number, y: number) => 1 / (1 + 10 ** ((y - x) / 400))
  for (let iter = 0; iter < 20000; iter++) {
    const grad: Record<string, number> = Object.fromEntries(names.map((n) => [n, 0]))
    const games: Record<string, number> = Object.fromEntries(names.map((n) => [n, 0]))
    for (const t of tallies) {
      const n = t.w + t.d + t.l
      const diff = t.w + t.d / 2 - n * expected(r[t.a], r[t.b])
      grad[t.a] += diff
      grad[t.b] -= diff
      games[t.a] += n
      games[t.b] += n
    }
    for (const n of names) if (!fixed(n) && games[n]) r[n] = Math.max(-1500, Math.min(4000, r[n] + (200 * grad[n]) / games[n]))
  }
  return Object.fromEntries(names.map((n) => [n, Math.round(r[n])]))
}
