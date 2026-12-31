import { useEffect, useRef } from 'react'
import type { Move } from 'chess.js'
import { CLASS_META, type ReviewedMove } from './review'

export type GameRecord = {
  id: string
  date: string
  pgn: string
  white: string
  black: string
  result: string
  playerColor?: 'w' | 'b'
}

const KEY = 'rookery.games'

export function loadGames(): GameRecord[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]')
  } catch {
    return []
  }
}

export function saveGame(game: GameRecord) {
  const games = [game, ...loadGames().filter((g) => g.id !== game.id)].slice(0, 50)
  localStorage.setItem(KEY, JSON.stringify(games))
}

export function Avatar({ name, hue, size = 40 }: { name: string; hue: number; size?: number }) {
  return (
    <span
      className="avatar"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.44,
        background: `linear-gradient(140deg, hsl(${hue} 55% 52%), hsl(${hue + 35} 60% 34%))`,
      }}
    >
      {name[0]}
    </span>
  )
}

type MoveListProps = {
  moves: Move[]
  ply: number
  onSelect?: (ply: number) => void
  reviewed?: ReviewedMove[]
}

export function MoveList({ moves, ply, onSelect, reviewed }: MoveListProps) {
  const active = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  // Keep the current move visible by scrolling the list itself. scrollIntoView
  // would also scroll the surrounding panel and make the controls above jump.
  useEffect(() => {
    const el = active.current
    const box = list.current
    if (!el || !box) return
    const top = el.offsetTop
    const bottom = top + el.offsetHeight
    if (top < box.scrollTop) box.scrollTop = top
    else if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight
  }, [ply, moves.length])

  const rows: number[] = []
  for (let i = 0; i < moves.length; i += 2) rows.push(i)

  const cell = (i: number) => {
    const m = moves[i]
    if (!m) return <span />
    const meta = reviewed?.[i] && CLASS_META[reviewed[i].cls]
    const notable = meta && !['best', 'excellent', 'good'].includes(reviewed![i].cls)
    return (
      <button
        ref={ply === i + 1 ? active : undefined}
        className={`ply${ply === i + 1 ? ' on' : ''}`}
        onClick={() => onSelect?.(i + 1)}
        disabled={!onSelect}
      >
        {m.san}
        {notable && (
          <span className="ply-mark" style={{ color: meta.color }}>
            {meta.symbol}
          </span>
        )}
      </button>
    )
  }

  if (moves.length === 0) return <div className="moves empty">No moves yet.</div>
  return (
    <div className="moves" ref={list}>
      {rows.map((i) => (
        <div className="move-row" key={i}>
          <span className="move-no">{i / 2 + 1}.</span>
          {cell(i)}
          {cell(i + 1)}
        </div>
      ))}
    </div>
  )
}
