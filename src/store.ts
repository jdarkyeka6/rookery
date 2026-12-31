// Everything the site remembers about the player lives in this browser:
// settings, rating, results against the bots, and puzzles made from their mistakes.
import { useSyncExternalStore } from 'react'

export const THEMES = {
  classic: { name: 'Classic', light: '#ebe4d2', dark: '#5d7d8f' },
  green: { name: 'Green', light: '#eeeed2', dark: '#769656' },
  wood: { name: 'Wood', light: '#f0d9b5', dark: '#b58863' },
  violet: { name: 'Violet', light: '#e9e4f0', dark: '#7d6ba8' },
  mono: { name: 'Mono', light: '#dcdcdc', dark: '#8a8a8a' },
} as const
export type ThemeId = keyof typeof THEMES

export type Settings = { theme: ThemeId; sound: boolean; unlockAll: boolean; fullEngineReview: boolean }

export type PlayedGame = {
  id: string
  date: string
  botId: string
  botName: string
  botElo: number
  result: 'win' | 'loss' | 'draw'
  /** Games where a hint or take-back was used do not change the rating. */
  rated: boolean
  ratingAfter: number
  accuracy?: number
  slips?: { inaccuracy: number; mistake: number; blunder: number }
}

export type Puzzle = {
  id: string
  fen: string
  /** Moves that count as solving it, in engine notation. */
  good: string[]
  bestSan: string
  playedSan: string
  reason: string
  gameId: string
  date: string
  solved: number
  failed: number
}

export type Profile = { settings: Settings; rating: number; games: PlayedGame[]; puzzles: Puzzle[] }

export const START_RATING = 800
const KEY = 'rookery.profile'
const DEFAULTS: Profile = {
  settings: { theme: 'classic', sound: true, unlockAll: false, fullEngineReview: false },
  rating: START_RATING,
  games: [],
  puzzles: [],
}

function load(): Profile {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return { ...DEFAULTS, ...saved, settings: { ...DEFAULTS.settings, ...saved.settings } }
  } catch {
    return DEFAULTS
  }
}

let state = load()
const listeners = new Set<() => void>()

export function getProfile() {
  return state
}

export function updateProfile(change: (p: Profile) => Profile) {
  state = change(state)
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // Storage full or blocked: keep going with the in-memory copy.
  }
  listeners.forEach((l) => l())
}

export function useProfile() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  updateProfile((p) => ({ ...p, settings: { ...p.settings, [key]: value } }))
}

/** Records a finished bot game and returns how much the rating moved. */
export function recordGame(g: Omit<PlayedGame, 'ratingAfter'>): number {
  if (state.games.some((x) => x.id === g.id)) return 0
  let delta = 0
  if (g.rated) {
    const expected = 1 / (1 + 10 ** ((g.botElo - state.rating) / 400))
    const score = g.result === 'win' ? 1 : g.result === 'draw' ? 0.5 : 0
    // Move fast for the first ten rated games so a new player finds their level quickly.
    const k = state.games.filter((x) => x.rated).length < 10 ? 64 : 32
    delta = Math.round(k * (score - expected))
  }
  updateProfile((p) => {
    const rating = Math.max(100, p.rating + delta)
    return { ...p, rating, games: [...p.games, { ...g, ratingAfter: rating }].slice(-500) }
  })
  return delta
}

export function recordReview(gameId: string, accuracy: number, slips: PlayedGame['slips']) {
  updateProfile((p) => ({
    ...p,
    games: p.games.map((g) => (g.id === gameId ? { ...g, accuracy, slips } : g)),
  }))
}

export function addPuzzles(found: Omit<Puzzle, 'solved' | 'failed'>[]) {
  updateProfile((p) => {
    const have = new Set(p.puzzles.map((x) => x.fen))
    const fresh = found.filter((x) => !have.has(x.fen)).map((x) => ({ ...x, solved: 0, failed: 0 }))
    return fresh.length ? { ...p, puzzles: [...p.puzzles, ...fresh].slice(-300) } : p
  })
}

export function recordPuzzle(id: string, solved: boolean) {
  updateProfile((p) => ({
    ...p,
    puzzles: p.puzzles.map((x) =>
      x.id === id ? { ...x, solved: x.solved + (solved ? 1 : 0), failed: x.failed + (solved ? 0 : 1) } : x,
    ),
  }))
}
