import { Chess } from 'chess.js'
import { getEngine, getMaxEngine } from './engine'

import type { FaceTraits } from './Face'

export type BotLines = {
  greet: string
  /** The bot captures something. */
  takes: string
  /** The bot loses a piece. */
  loses: string
  check: string
  win: string
  lose: string
  draw: string
}

export type Bot = {
  id: string
  name: string
  elo: number
  tier: string
  /** Short "who they are" line shown under the name. */
  tagline: string
  bio: string
  style: string
  face: FaceTraits
  lines: BotLines
}

export const BOTS: Bot[] = [
  {
    id: 'pip', name: 'Pip', elo: 100, tier: 'Beginner',
    tagline: 'Age 6 · learned the rules yesterday',
    bio: 'Pip was taught chess by an older cousin over one rainy afternoon and has not stopped talking about the horsey since.',
    style: 'Moves whichever piece looks the most fun. Leaves everything hanging.',
    face: { bg: '#2f6b4a', skin: '#f3c9a5', shirt: '#f2c641', hair: { style: 'spiky', color: '#c9722e' }, eyes: 'wide', brows: 'raised', mouth: 'grin', gapTooth: true, freckles: true },
    lines: {
      greet: 'Hi! I know how the horsey moves now!',
      takes: 'I got one! I got one!',
      loses: 'Hey, I was using that.',
      check: 'Check! Is that good?',
      win: 'I WON? Mum! MUM!',
      lose: 'Good game. Can we play again?',
      draw: 'Does a tie mean we both win?',
    },
  },
  {
    id: 'dot', name: 'Dot', elo: 250, tier: 'Beginner',
    tagline: 'Age 9 · school chess club, week three',
    bio: 'Dot joined chess club because her best friend did. She has one rule: if a check exists, play it.',
    style: 'Checks you at every opportunity, whether or not it helps.',
    face: { bg: '#2b6a66', skin: '#8d5a3b', shirt: '#e8647a', hair: { style: 'buns', color: '#2a1a14' }, eyes: 'happy', brows: 'raised', mouth: 'grin', blush: true },
    lines: {
      greet: 'Ready? I am going to check you SO much.',
      takes: 'Yoink!',
      loses: 'Oh no. That one was my favourite.',
      check: 'Check! Check check check!',
      win: 'Wait, that was checkmate? I did a checkmate!',
      lose: 'You are really good. Are you a grown-up?',
      draw: 'Nobody won? That is kind of boring.',
    },
  },
  {
    id: 'marlo', name: 'Marlo', elo: 400, tier: 'Beginner',
    tagline: 'Age 24 · plays between surf sessions',
    bio: 'Marlo keeps a magnetic board in the van and plays whoever is parked next to him. Winning is not really the point.',
    style: 'Relaxed to a fault. Knows the rules, forgets about the queen.',
    face: { bg: '#2a6079', skin: '#d9a273', shirt: '#4fb3a5', hair: { style: 'long', color: '#d8b46a' }, eyes: 'sleepy', brows: 'flat', mouth: 'smile', beard: 'stubble' },
    lines: {
      greet: 'Hey. No stress, just a chill game.',
      takes: 'Oh nice, free stuff.',
      loses: 'Ah. Was that not protected? Fair enough.',
      check: 'Check, I think.',
      win: 'Whoa. Did not see that coming either.',
      lose: 'Nicely played. Good vibes.',
      draw: 'A draw. Everybody leaves happy.',
    },
  },
  {
    id: 'juno', name: 'Juno', elo: 600, tier: 'Novice',
    tagline: 'Age 19 · art student',
    bio: 'Juno got into chess for the look of the pieces and stayed for the patterns. She sketches positions she likes.',
    style: 'Grabs what you leave hanging, then loses the thread.',
    face: { bg: '#3b4f8a', skin: '#f1d2b6', shirt: '#22252b', hair: { style: 'bob', color: '#3e6fd6' }, eyes: 'dot', brows: 'flat', mouth: 'smirk', glasses: true, earrings: true },
    lines: {
      greet: 'Go easy, I mostly play for the aesthetics.',
      takes: 'You left that out, so I am taking it.',
      loses: 'Hm. That ruins the composition.',
      check: 'Check. Pretty diagonal, no?',
      win: 'Oh! I am framing this one.',
      lose: 'Well played. That finish was actually lovely.',
      draw: 'Balanced. I can live with balanced.',
    },
  },
  {
    id: 'bram', name: 'Bram', elo: 800, tier: 'Novice',
    tagline: 'Age 71 · retired baker',
    bio: 'Bram played every Sunday behind the bakery counter for forty years. He opens solidly, then cannot resist an adventure.',
    style: 'Sound for ten moves, then gets creative.',
    face: { bg: '#4a3f7a', skin: '#eec3a2', shirt: '#f4efe6', hair: { style: 'bald', color: '#d9d9d9' }, eyes: 'happy', brows: 'raised', mouth: 'smile', beard: 'mustache', blush: true },
    lines: {
      greet: 'Sit down, sit down. White or black, my friend?',
      takes: 'Thank you kindly, I will have that.',
      loses: 'Ach. My wife always said I rush.',
      check: 'Check! Watch your king, young one.',
      win: 'Ha! Forty years of Sundays, that is what that was.',
      lose: 'Well done. You earned a pastry.',
      draw: 'A fair result. Same time next week?',
    },
  },
  {
    id: 'ines', name: 'Ines', elo: 1000, tier: 'Casual',
    tagline: 'Age 28 · café regular',
    bio: 'Ines plays blitz over espresso at the same corner table every morning and trash-talks in three languages.',
    style: 'Spots one-move tactics. Misses the second move.',
    face: { bg: '#5a3d86', skin: '#c98f62', shirt: '#e8b04a', hair: { style: 'curly', color: '#2b1b17' }, eyes: 'wide', brows: 'raised', mouth: 'smirk', earrings: true },
    lines: {
      greet: 'One game before my coffee gets cold?',
      takes: 'You were not using that, were you?',
      loses: 'Okay, okay. That one stung.',
      check: 'Check, cariño.',
      win: 'And that is why I pay for nobody\'s coffee.',
      lose: 'Fine. This round is on me.',
      draw: 'Draw? We split the bill then.',
    },
  },
  {
    id: 'otto', name: 'Otto', elo: 1200, tier: 'Casual',
    tagline: 'Age 45 · accountant',
    bio: 'Otto treats every game like an audit. He counts attackers and defenders twice before touching a piece.',
    style: 'Sensible and tidy. Punishes loose pieces.',
    face: { bg: '#6a3a7c', skin: '#f0cfae', shirt: '#dfe5ee', hair: { style: 'sidepart', color: '#5b4636' }, eyes: 'dot', brows: 'flat', mouth: 'flat', glasses: true },
    lines: {
      greet: 'Good day. I trust you have counted your pawns.',
      takes: 'That piece was undefended. I checked twice.',
      loses: 'An accounting error on my part.',
      check: 'Check. Please respond accordingly.',
      win: 'The books balance. Thank you for the game.',
      lose: 'I will be reviewing where the numbers went wrong.',
      draw: 'A neutral ledger. Acceptable.',
    },
  },
  {
    id: 'vera', name: 'Vera', elo: 1400, tier: 'Club',
    tagline: 'Age 63 · club captain',
    bio: 'Vera has run her town chess club for three decades and has beaten most of its members since they were children.',
    style: 'Patient and steady, with a mean endgame.',
    face: { bg: '#7a3a6c', skin: '#e9c4a6', shirt: '#3d6b5c', hair: { style: 'bun', color: '#b9bcc4' }, eyes: 'sharp', brows: 'flat', mouth: 'flat', glasses: true, earrings: true },
    lines: {
      greet: 'Shake hands first. We do things properly here.',
      takes: 'You must look after your pieces, dear.',
      loses: 'Hm. Noted.',
      check: 'Check.',
      win: 'Endgames, dear. Study your endgames.',
      lose: 'Well played. I shall want a rematch on club night.',
      draw: 'A draw is nothing to be ashamed of.',
    },
  },
  {
    id: 'soren', name: 'Søren', elo: 1600, tier: 'Club',
    tagline: 'Age 34 · bridge engineer',
    bio: 'Søren builds bridges by day and pawn structures by night. He distrusts anything he has not calculated.',
    style: 'Calculates cleanly and rarely drops material.',
    face: { bg: '#863a57', skin: '#f2d3b8', shirt: '#394150', hair: { style: 'beanie', color: '#c9722e' }, eyes: 'dot', brows: 'flat', mouth: 'smile', beard: 'full' },
    lines: {
      greet: 'Hej. Let us see whose structure holds.',
      takes: 'That was load-bearing, I think.',
      loses: 'A miscalculation. It happens under stress.',
      check: 'Check. The supports are failing.',
      win: 'It held. Good game.',
      lose: 'Your design was better. Tak for the game.',
      draw: 'Stable on both sides. Fine.',
    },
  },
  {
    id: 'kaya', name: 'Kaya', elo: 1800, tier: 'Advanced',
    tagline: 'Age 22 · park blitz hustler',
    bio: 'Kaya made her name at the stone tables in the park, playing five-minute games for lunch money and never once offering a draw.',
    style: 'Sharp tactician who goes straight for your king.',
    face: { bg: '#8f3a44', skin: '#a56b46', shirt: '#22252b', hair: { style: 'short', color: '#1d1512' }, eyes: 'sharp', brows: 'angry', mouth: 'smirk', headband: '#e5483f' },
    lines: {
      greet: 'Clock is running. Try to keep up.',
      takes: 'Mine now.',
      loses: 'Cute. It will not save you.',
      check: 'Check. Run.',
      win: 'Next!',
      lose: 'Alright. Respect. Again, double or nothing?',
      draw: 'A draw? I do not do draws. Again.',
    },
  },
  {
    id: 'lev', name: 'Lev', elo: 2000, tier: 'Expert',
    tagline: 'Age 68 · old-school coach',
    bio: 'Lev has coached three generations of juniors with the same battered endgame manual and the same four proverbs.',
    style: 'Positional. Collects small advantages and never gives them back.',
    face: { bg: '#8a4a2f', skin: '#ecc6a4', shirt: '#6b5a48', hair: { style: 'short', color: '#cfd2d6' }, eyes: 'sleepy', brows: 'flat', mouth: 'smile', glasses: true, beard: 'full' },
    lines: {
      greet: 'Sit. We play slowly and we think.',
      takes: 'A pawn is a pawn.',
      loses: 'Good. You are learning.',
      check: 'Check. Do not panic, think.',
      win: 'The small advantages add up. Remember this.',
      lose: 'Excellent. Today the student teaches.',
      draw: 'A correct result between correct players.',
    },
  },
  {
    id: 'anouk', name: 'Anouk', elo: 2200, tier: 'Master',
    tagline: 'Age 26 · national master',
    bio: 'Anouk earned her title at nineteen and now streams opening prep to an audience that mostly comes for the dry commentary.',
    style: 'Deep preparation and clean technique. Converts every edge.',
    face: { bg: '#7d5a26', skin: '#e3b58f', shirt: '#7b4fc9', hair: { style: 'long', color: '#1f1a1c' }, eyes: 'sharp', brows: 'raised', mouth: 'smirk', earrings: true },
    lines: {
      greet: 'I have looked at this opening for about two hundred hours. You?',
      takes: 'That was in my notes.',
      loses: 'Interesting. Not in the file.',
      check: 'Check, as planned.',
      win: 'Chat called it on move twelve.',
      lose: 'Okay, that goes in the file. Well played.',
      draw: 'A theoretical draw. I will allow it.',
    },
  },
  {
    id: 'radek', name: 'Radek', elo: 2500, tier: 'Grandmaster',
    tagline: 'Age 38 · grandmaster',
    bio: 'Radek has spent twenty years on the open-tournament circuit, living out of a suitcase and winning rook endgames at midnight.',
    style: 'Relentless pressure. Good luck finding counterplay.',
    face: { bg: '#6d6524', skin: '#e7bd9a', shirt: '#2c3440', hair: { style: 'slick', color: '#2a2320' }, eyes: 'sharp', brows: 'angry', mouth: 'flat', beard: 'stubble' },
    lines: {
      greet: 'Let us begin.',
      takes: 'Yes.',
      loses: 'A temporary matter.',
      check: 'Check.',
      win: 'As expected. Thank you.',
      lose: 'You played a very good game. I mean that.',
      draw: 'Draw. You defended well.',
    },
  },
  {
    id: 'isolde', name: 'Isolde', elo: 2800, tier: 'Super GM',
    tagline: 'Age 31 · world top ten',
    bio: 'Isolde plays as if she has already seen the game. Opponents describe losing to her as being politely walked to the door.',
    style: 'World-elite. Every move has a point you will understand later.',
    face: { bg: '#4f6a2a', skin: '#f3d9c4', shirt: '#f4efe6', hair: { style: 'bob', color: '#e3e6ea' }, eyes: 'sleepy', brows: 'flat', mouth: 'smile' },
    lines: {
      greet: 'Good luck. Play what you believe in.',
      takes: 'That had to go, I am afraid.',
      loses: 'Yes. I thought you might.',
      check: 'Check.',
      win: 'Thank you. You held longer than most.',
      lose: 'Remarkable. Please show me what you saw.',
      draw: 'A fine game. Truly.',
    },
  },
  {
    id: 'apex', name: 'Apex', elo: 3000, tier: 'Engine',
    tagline: 'Full Stockfish · every core · no limiter',
    bio: 'Apex is not a person. It is full-size Stockfish running on every processor core you have, with a small speaker bolted on.',
    style: 'Perfect, as far as anyone can tell. No human has a chance.',
    face: { bg: '#2c3440', skin: '#d5dbe2', shirt: '#7d8792', robot: true },
    lines: {
      greet: 'Evaluation: 0.0. That will change.',
      takes: 'Material acquired.',
      loses: 'Sacrifice accepted. This was calculated.',
      check: 'Check. Forced line detected.',
      win: 'Result as predicted. Thank you for the data.',
      lose: 'Error. This outcome is not in the search tree.',
      draw: 'Draw. Your play was near optimal.',
    },
  },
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

/** Bots at or above this rating use Stockfish's own Elo limiter. */
const LIMITER_FROM = 2000

/**
 * How much a bot's choice wanders from the best move, in centipawns. A bot is
 * about e times less likely to pick a move for every `noise` centipawns it is
 * worse than the best one. At 100 Elo this is so large that losing a queen
 * barely registers; by 1800 the bot almost always plays a top move.
 */
export function moveNoise(elo: number) {
  return 900 * Math.exp(-0.0022 * (elo - 100))
}

/** Chance that a bot ignores the position entirely and plays any legal move. */
export function randomMoveChance(elo: number) {
  return Math.max(0, 0.3 * (1 - (elo - 100) / 600))
}

/**
 * Picks a move from scored candidates: every legal move is in the running, and
 * worse moves are less likely by an amount set by the bot's rating. Mates count
 * as a large but finite swing, so weak bots can miss them like any other tactic.
 */
export function chooseMove(candidates: { move: string; score: number }[], elo: number) {
  const noise = moveNoise(elo)
  const best = Math.max(...candidates.map((c) => c.score))
  const weights = candidates.map((c) => Math.exp(Math.max(c.score - best, -1500) / noise))
  let roll = Math.random() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < candidates.length; i++) {
    roll -= weights[i]
    if (roll <= 0) return candidates[i].move
  }
  return candidates[0].move
}

/**
 * Picks the bot's move for the position.
 *
 * From 2000 up we lean on Stockfish's built-in Elo limiter. The 3000 bot is the
 * full-size engine on every core with no limiter, thinking for `thinkMs`. Below that, the engine scores every legal move
 * and the bot picks among all of them with rating-dependent noise, so weaker
 * bots hang pieces, miss captures and overlook mates the way real players do.
 */
export async function pickBotMove(fen: string, elo: number, thinkMs = 1500): Promise<string> {
  const engine = getEngine()
  const chess = new Chess(fen)
  const legal = chess.moves({ verbose: true })
  if (legal.length === 0) return ''
  if (legal.length === 1) return legal[0].lan

  if (elo >= 3000) {
    const max = await getMaxEngine()
    return (await max.engine.search(fen, { movetime: thinkMs })).bestmove
  }
  if (elo >= LIMITER_FROM) return (await engine.search(fen, { movetime: 350, elo })).bestmove

  if (Math.random() < randomMoveChance(elo)) {
    return legal[Math.floor(Math.random() * legal.length)].lan
  }

  const { lines, bestmove } = await engine.search(fen, { depth: 6, multipv: legal.length })
  if (lines.length === 0) return bestmove

  const sign = chess.turn() === 'w' ? 1 : -1
  return chooseMove(
    lines.map((l) => ({ move: l.pv[0], score: l.score * sign })),
    elo,
  )
}
