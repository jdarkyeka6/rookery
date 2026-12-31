import { Chess, type Move, type Square } from 'chess.js'
import { formatScore, MATE_SCORE, winPct, type Engine, type Line } from './engine'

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
  /** Plain-English reason a weak move is weak; empty for good moves. */
  reason: string
  /** The mover's win chance before the move, 0-100. */
  winBefore: number
  /** Moves that would have been fine here, in engine notation. */
  good: string[]
}

export type SideSummary = { accuracy: number; counts: Record<MoveClass, number> }

export type Review = {
  positions: PositionEval[]
  moves: ReviewedMove[]
  white: SideSummary
  black: SideSummary
}

const PIECE_VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }
const PIECE_NAME: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }

/** Material on the board for `color` minus the other side, in pawns. */
function material(chess: Chess, color: 'w' | 'b') {
  let total = 0
  for (const row of chess.board()) {
    for (const piece of row) {
      if (piece && piece.type !== 'k') total += PIECE_VALUE[piece.type] * (piece.color === color ? 1 : -1)
    }
  }
  return total
}

function playUci(chess: Chess, uci: string) {
  try {
    return chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  } catch {
    return null
  }
}

/** Works out, from the engine's reply, what actually goes wrong after a weak move. */
function explain(move: Move, before: PositionEval, after: PositionEval, bestSan: string | undefined) {
  const mine = (mate: number | undefined) => mate !== undefined && (move.color === 'w' ? mate > 0 : mate < 0)
  const theirs = (mate: number | undefined) => mate !== undefined && (move.color === 'w' ? mate < 0 : mate > 0)
  const afterMate = after.lines[0]?.mate
  const beforeMate = before.lines[0]?.mate

  if (theirs(afterMate) && !theirs(beforeMate)) {
    const n = Math.abs(afterMate!)
    return n === 1 ? 'It allows checkmate on the very next move.' : `It allows a forced checkmate in ${n}.`
  }
  if (mine(beforeMate) && !mine(afterMate) && bestSan) {
    return `It misses a forced checkmate in ${Math.abs(beforeMate!)}, starting with ${bestSan}.`
  }

  // What does the other side do about it?
  const reply = after.lines[0]?.pv ?? []
  const board = new Chess(move.after)
  const start = material(board, move.color)
  const first = reply[0] ? playUci(board, reply[0]) : null
  if (first?.captured) {
    const taken = PIECE_VALUE[first.captured]
    const canRetake = board.moves({ verbose: true }).some((m) => m.to === first.to)
    if ((!canRetake && taken >= 1) || taken > PIECE_VALUE[first.piece]) {
      const name = PIECE_NAME[first.captured]
      if (first.to === move.to) return `The ${name} it puts on ${move.to} can simply be taken: ${first.san}.`
      return canRetake
        ? `It lets the ${name} on ${first.to} be won for less: ${first.san}.`
        : `It leaves the ${name} on ${first.to} undefended, and ${first.san} takes it for free.`
    }
  }
  if (first) {
    const sans = [first.san]
    for (const uci of reply.slice(1, 5)) {
      const m = playUci(board, uci)
      if (!m) break
      sans.push(m.san)
    }
    // Only count the swing once the other side has had the last word.
    const lost = start - material(board, move.color)
    if (lost >= 2 && sans.length >= 3) {
      const how = first.san.includes('+') ? `${first.san} comes with check and` : `${first.san}`
      return `${how} wins material by force: ${sans.slice(0, 3).join(' ')}.`
    }
  }

  // Nothing was lost, so what was missed?
  if (bestSan && before.best) {
    const was = new Chess(move.before)
    const had = material(was, move.color)
    const best = playUci(was, before.best)
    for (const uci of (before.lines[0]?.pv ?? []).slice(1, 3)) if (!playUci(was, uci)) break
    const gain = material(was, move.color) - had
    if (best?.captured && gain >= 2) return `It misses ${bestSan}, which wins the ${PIECE_NAME[best.captured]}.`
    if (gain >= 2) return `It misses ${bestSan}, which wins material.`
  }
  return 'Nothing is lost at once, but it hands the other side an easier game.'
}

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

function describe(cls: MoveClass, san: string, bestSan: string | undefined, reason: string) {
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
      return `${san} is an inaccuracy. ${reason}${alt}`
    case 'mistake':
      return `${san} is a mistake. ${reason}${alt}`
    case 'blunder':
      return `${san} is a blunder. ${reason}${alt}`
  }
}

const emptyCounts = () =>
  Object.fromEntries(CLASS_ORDER.map((c) => [c, 0])) as Record<MoveClass, number>

export async function analyseGame(
  engine: Engine,
  startFen: string,
  moves: Move[],
  depth: number,
  onProgress: (done: number, total: number) => void,
  signal: { cancelled: boolean },
): Promise<Review | null> {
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
    const weak = cls === 'inaccuracy' || cls === 'mistake' || cls === 'blunder'
    const reason = weak ? explain(move, before, after, bestSan) : ''
    // The second engine line also counts as right when it is nearly as good as the first.
    const second = before.lines[1]
    const good = [before.best, second && wBefore - forMover(second.score) < 3 ? second.pv[0] : undefined].filter(
      (m): m is string => !!m,
    )

    return {
      move,
      cls,
      loss,
      accuracy: Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669)),
      bestSan,
      bestLine,
      comment: describe(cls, move.san, bestSan, reason),
      reason,
      winBefore: wBefore,
      good,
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
