import { Chess, type Move, type Square } from 'chess.js'
import { formatScore, getEngine, MATE_SCORE, winPct, type Line } from './engine'

export type MoveClass =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder'

export const CLASS_ORDER: MoveClass[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'inaccuracy',
  'mistake',
  'blunder',
]

export const CLASS_META: Record<MoveClass, { label: string; symbol: string; color: string }> = {
  brilliant: { label: 'Brilliant', symbol: '!!', color: '#1fc8b0' },
  great: { label: 'Great', symbol: '!', color: '#5f9bf5' },
  best: { label: 'Best', symbol: '★', color: '#86c05a' },
  excellent: { label: 'Excellent', symbol: '✓', color: '#86c05a' },
  good: { label: 'Good', symbol: '·', color: '#9fb08c' },
  inaccuracy: { label: 'Inaccuracy', symbol: '?!', color: '#f2c641' },
  mistake: { label: 'Mistake', symbol: '?', color: '#f09237' },
  blunder: { label: 'Blunder', symbol: '??', color: '#e5483f' },
}

export type PositionEval = {
  score: number
  label: string
  best?: string
  lines: Line[]
}

export type ReviewedMove = {
  move: Move
  cls: MoveClass
  /** Win-chance points the mover gave up, 0-100. */
  loss: number
  accuracy: number
  bestSan?: string
  bestLine: string[]
  comment: string
}

export type SideSummary = { accuracy: number; counts: Record<MoveClass, number> }

export type Review = {
  positions: PositionEval[]
  moves: ReviewedMove[]
  white: SideSummary
  black: SideSummary
}

const PIECE_VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }

function evalTerminal(chess: Chess): PositionEval | null {
  if (chess.isCheckmate()) {
    const score = chess.turn() === 'w' ? -MATE_SCORE : MATE_SCORE
    return { score, label: formatScore(score), lines: [] }
  }
  if (chess.isGameOver()) return { score: 0, label: '½-½', lines: [] }
  return null
}

function pvToSan(fen: string, pv: string[], max = 6) {
  const chess = new Chess(fen)
  const out: string[] = []
  for (const uci of pv.slice(0, max)) {
    try {
      out.push(chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san)
    } catch {
      break
    }
  }
  return out
}

/** True when the move leaves the moved piece to be won for less than it is worth. */
function isSacrifice(move: Move) {
  if (move.piece === 'p' || move.piece === 'k' || move.promotion) return false
  const moved = PIECE_VALUE[move.piece]
  const captured = move.captured ? PIECE_VALUE[move.captured] : 0
  if (moved - captured < 2) return false
  const after = new Chess(move.after)
  const enemy = move.color === 'w' ? 'b' : 'w'
  const attackers = after.attackers(move.to as Square, enemy)
  if (attackers.length === 0) return false
  const cheapest = Math.min(...attackers.map((sq) => PIECE_VALUE[after.get(sq)?.type ?? 'k']))
  const defended = after.attackers(move.to as Square, move.color).length > 0
  return cheapest < moved || !defended
}

function classify(loss: number): MoveClass {
  if (loss < 2) return 'excellent'
  if (loss < 5) return 'good'
  if (loss < 10) return 'inaccuracy'
  if (loss < 20) return 'mistake'
  return 'blunder'
}

function describe(cls: MoveClass, san: string, bestSan: string | undefined, allowsMate: boolean) {
  const alt = bestSan ? ` ${bestSan} was the engine's choice.` : ''
  switch (cls) {
    case 'brilliant':
      return `${san} is brilliant. It gives up material and is still the strongest move on the board.`
    case 'great':
      return `${san} is a great find. It was the only move that kept the position where it should be.`
    case 'best':
      return `${san} is the best move.`
    case 'excellent':
      return `${san} is excellent, almost as good as the top move.${alt}`
    case 'good':
      return `${san} is a decent move.${alt}`
    case 'inaccuracy':
      return `${san} is an inaccuracy. It gives away a little of the position.${alt}`
    case 'mistake':
      return `${san} is a mistake.${allowsMate ? ' It allows a forced mate.' : ''}${alt}`
    case 'blunder':
      return `${san} is a blunder.${allowsMate ? ' It allows a forced mate.' : ' It throws away most of the position.'}${alt}`
  }
}

const emptyCounts = () =>
  Object.fromEntries(CLASS_ORDER.map((c) => [c, 0])) as Record<MoveClass, number>

export async function analyseGame(
  startFen: string,
  moves: Move[],
  depth: number,
  onProgress: (done: number, total: number) => void,
  signal: { cancelled: boolean },
): Promise<Review | null> {
  const engine = getEngine()
  const fens = [startFen, ...moves.map((m) => m.after)]
  const positions: PositionEval[] = []

  for (let i = 0; i < fens.length; i++) {
    if (signal.cancelled) return null
    const terminal = evalTerminal(new Chess(fens[i]))
    if (terminal) {
      positions.push(terminal)
    } else {
      const { lines, bestmove } = await engine.search(fens[i], { depth, multipv: 2 })
      const top = lines[0]
      positions.push({
        score: top?.score ?? 0,
        label: top ? formatScore(top.score, top.mate) : '0.0',
        best: top?.pv[0] ?? bestmove,
        lines,
      })
    }
    onProgress(i + 1, fens.length)
  }
  if (signal.cancelled) return null

  const reviewed: ReviewedMove[] = moves.map((move, i) => {
    const before = positions[i]
    const after = positions[i + 1]
    const forMover = (score: number) => (move.color === 'w' ? winPct(score) : 100 - winPct(score))
    const wBefore = forMover(before.score)
    const wAfter = forMover(after.score)
    const isBest = move.lan === before.best
    const loss = isBest ? 0 : Math.max(0, wBefore - wAfter)

    let cls: MoveClass = isBest ? 'best' : classify(loss)
    if (isBest) {
      const second = before.lines[1]
      const prev = moves[i - 1]
      const recapture = !!move.captured && prev?.to === move.to
      const onlyMove = second !== undefined && wBefore - forMover(second.score) >= 12 && wBefore > 35
      if (isSacrifice(move) && wAfter >= 45 && wBefore < 97) cls = 'brilliant'
      else if (onlyMove && !recapture) cls = 'great'
    }

    const bestLine = pvToSan(move.before, before.lines[0]?.pv ?? [])
    const bestSan = isBest ? undefined : bestLine[0]
    const afterMate = after.lines[0]?.mate
    const allowsMate =
      afterMate !== undefined && (move.color === 'w' ? afterMate < 0 : afterMate > 0) && before.lines[0]?.mate === undefined

    return {
      move,
      cls,
      loss,
      accuracy: Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669)),
      bestSan,
      bestLine,
      comment: describe(cls, move.san, bestSan, allowsMate),
    }
  })

  const summarise = (color: 'w' | 'b'): SideSummary => {
    const mine = reviewed.filter((r) => r.move.color === color)
    const counts = emptyCounts()
    for (const r of mine) counts[r.cls]++
    const accuracy = mine.length ? mine.reduce((a, r) => a + r.accuracy, 0) / mine.length : 0
    return { accuracy, counts }
  }

  return { positions, moves: reviewed, white: summarise('w'), black: summarise('b') }
}
