import { Chess } from 'chess.js'
import { getEngine } from './engine'

export type Bot = {
  id: string
  name: string
  elo: number
  tier: string
  blurb: string
  hue: number
}

export const BOTS: Bot[] = [
  { id: 'pip', name: 'Pip', elo: 100, tier: 'Beginner', blurb: 'Just learned how the horse moves. Hangs everything.', hue: 140 },
  { id: 'dot', name: 'Dot', elo: 250, tier: 'Beginner', blurb: 'Loves checks. Any check. Even bad ones.', hue: 160 },
  { id: 'marlo', name: 'Marlo', elo: 400, tier: 'Beginner', blurb: 'Knows the rules, forgets the queen.', hue: 180 },
  { id: 'juno', name: 'Juno', elo: 600, tier: 'Novice', blurb: 'Takes what you leave hanging, most of the time.', hue: 200 },
  { id: 'bram', name: 'Bram', elo: 800, tier: 'Novice', blurb: 'Solid for ten moves, then gets creative.', hue: 215 },
  { id: 'ines', name: 'Ines', elo: 1000, tier: 'Casual', blurb: 'Spots one-move tactics. Misses the second move.', hue: 230 },
  { id: 'otto', name: 'Otto', elo: 1200, tier: 'Casual', blurb: 'Plays sensible chess and punishes loose pieces.', hue: 250 },
  { id: 'vera', name: 'Vera', elo: 1400, tier: 'Club', blurb: 'A steady club player with a mean endgame.', hue: 270 },
  { id: 'soren', name: 'Søren', elo: 1600, tier: 'Club', blurb: 'Calculates cleanly and rarely drops material.', hue: 290 },
  { id: 'kaya', name: 'Kaya', elo: 1800, tier: 'Advanced', blurb: 'Sharp tactician. Do not leave your king in the centre.', hue: 320 },
  { id: 'lev', name: 'Lev', elo: 2000, tier: 'Expert', blurb: 'Expert strength. Squeezes small advantages.', hue: 345 },
  { id: 'anouk', name: 'Anouk', elo: 2200, tier: 'Master', blurb: 'Master level. Your mistakes will be converted.', hue: 10 },
  { id: 'radek', name: 'Radek', elo: 2500, tier: 'Grandmaster', blurb: 'Grandmaster strength. Good luck finding counterplay.', hue: 25 },
  { id: 'isolde', name: 'Isolde', elo: 2800, tier: 'Super GM', blurb: 'World-elite play. Every move has a point.', hue: 38 },
  { id: 'apex', name: 'Apex', elo: 3000, tier: 'Engine', blurb: 'Stockfish with the limiter off. No human has a chance.', hue: 48 },
]

export type TimeControl = { label: string; base: number; inc: number }

/** Base time in seconds plus increment in seconds per move. */
export const TIME_CONTROLS: TimeControl[] = [
  { label: '1 min', base: 60, inc: 0 },
  { label: '3 min', base: 180, inc: 0 },
  { label: '3 | 2', base: 180, inc: 2 },
  { label: '5 min', base: 300, inc: 0 },
  { label: '10 min', base: 600, inc: 0 },
  { label: '15 | 10', base: 900, inc: 10 },
]

const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, t))

/**
 * Picks the bot's move for the position.
 *
 * From 1350 up we lean on Stockfish's built-in Elo limiter. Below that the limiter
 * bottoms out, so we look at the engine's top candidates with a shallow search and
 * choose among them with noise that grows as the rating drops, plus an outright
 * random move some of the time. That gives the weakest bots believable blunders.
 */
export async function pickBotMove(fen: string, elo: number): Promise<string> {
  const engine = getEngine()
  const chess = new Chess(fen)
  const legal = chess.moves({ verbose: true })
  if (legal.length === 0) return ''
  if (legal.length === 1) return legal[0].lan

  if (elo >= 3000) return (await engine.search(fen, { movetime: 1200 })).bestmove
  if (elo >= 1350) return (await engine.search(fen, { movetime: 350, elo })).bestmove

  const t = (elo - 100) / 1200
  if (Math.random() < lerp(0.5, 0.03, t)) {
    return legal[Math.floor(Math.random() * legal.length)].lan
  }

  const depth = elo < 500 ? 3 : elo < 900 ? 5 : 7
  const { lines, bestmove } = await engine.search(fen, { depth, multipv: Math.min(6, legal.length) })
  if (lines.length === 0) return bestmove

  const sign = chess.turn() === 'w' ? 1 : -1
  const temperature = lerp(260, 45, t)
  const best = Math.max(...lines.map((l) => l.score * sign))
  const weights = lines.map((l) => Math.exp((Math.max(l.score * sign, best - 1500) - best) / temperature))
  let roll = Math.random() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < lines.length; i++) {
    roll -= weights[i]
    if (roll <= 0) return lines[i].pv[0]
  }
  return lines[0].pv[0]
}
