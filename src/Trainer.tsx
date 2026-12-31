import { useState } from 'react'
import { Chess } from 'chess.js'
import { Board, type BoardArrow } from './Board'
import { playSound } from './sound'

export type Drill = {
  id: string
  fen: string
  /** Moves that count as right, in engine notation. */
  good: string[]
  bestSan: string
  playedSan: string
  reason: string
}

type Props = {
  title: string
  drills: Drill[]
  /** Called once per drill with whether the first try was right. */
  onResult?: (drill: Drill, solved: boolean) => void
  onExit: () => void
  exitLabel: string
}

/** Shows positions where a weak move was played and asks for a better one. */
export function Trainer({ title, drills, onResult, onExit, exitLabel }: Props) {
  const [index, setIndex] = useState(0)
  const [state, setState] = useState<'ask' | 'wrong' | 'right' | 'shown'>('ask')
  const [tries, setTries] = useState(0)
  const [solvedFen, setSolvedFen] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const [lastTry, setLastTry] = useState('')

  if (index >= drills.length) {
    return (
      <div className="done-box">
        <h1>{drills.length === 0 ? 'Nothing to practise' : 'All done'}</h1>
        <p className="muted">
          {drills.length === 0
            ? 'There are no mistakes here to work on.'
            : `You found the better move first time in ${score} of ${drills.length}.`}
        </p>
        <button className="btn primary" onClick={onExit}>{exitLabel}</button>
      </div>
    )
  }

  const drill = drills[index]
  const side = drill.fen.split(' ')[1] === 'b' ? 'b' : 'w'
  const best = drill.good[0]
  const done = state === 'right' || state === 'shown'

  const report = (solved: boolean) => {
    if (tries === 0) {
      onResult?.(drill, solved)
      if (solved) setScore((s) => s + 1)
    }
    setTries((t) => t + 1)
  }

  const onMove = (from: string, to: string, promotion?: string) => {
    const chess = new Chess(drill.fen)
    let san: string
    try {
      san = chess.move({ from, to, promotion }).san
    } catch {
      return
    }
    const right = drill.good.includes(from + to + (promotion ?? ''))
    report(right)
    setLastTry(san)
    if (right) {
      setSolvedFen(chess.fen())
      setState('right')
      playSound('right')
    } else {
      setState('wrong')
      playSound('wrong')
    }
  }

  const reveal = () => {
    report(false)
    setState('shown')
  }

  const next = () => {
    setIndex((i) => i + 1)
    setState('ask')
    setTries(0)
    setSolvedFen(null)
    setLastTry('')
  }

  const arrows: BoardArrow[] =
    state === 'shown' ? [{ startSquare: best.slice(0, 2), endSquare: best.slice(2, 4), color: '#86c05a' }] : []

  return (
    <div className="stage">
      <div className="board-col">
        <div className="player-strip">
          <strong>{side === 'w' ? 'White' : 'Black'} to move</strong>
          <span className="thinking">{index + 1} of {drills.length}</span>
        </div>
        <Board
          fen={solvedFen ?? drill.fen}
          orientation={side}
          movable={done ? undefined : side}
          onMove={onMove}
          arrows={arrows}
        />
      </div>

      <aside className="panel">
        <div className="panel-head">
          <span>{title}</span>
          <span className="muted">{score} right</span>
        </div>
        <div className={`drill ${state}`}>
          {state === 'ask' && (
            <>
              <strong>Find a better move than {drill.playedSan}.</strong>
              <p className="muted">In the game {drill.playedSan} was played here. {drill.reason}</p>
            </>
          )}
          {state === 'wrong' && (
            <>
              <strong>{lastTry} is not it.</strong>
              <p className="muted">
                {lastTry === drill.playedSan ? 'That is the move from the game. ' : ''}Have another look, or see the answer.
              </p>
            </>
          )}
          {state === 'right' && (
            <>
              <strong>Yes, {lastTry}.</strong>
              <p className="muted">
                {lastTry === drill.bestSan ? 'That is the engine’s first choice.' : `That works. The engine’s first choice was ${drill.bestSan}.`}
              </p>
            </>
          )}
          {state === 'shown' && (
            <>
              <strong>The move was {drill.bestSan}.</strong>
              <p className="muted">It is marked on the board.</p>
            </>
          )}
        </div>
        <div className="controls">
          {done ? (
            <button className="btn primary" onClick={next}>
              {index + 1 < drills.length ? 'Next' : 'Finish'}
            </button>
          ) : (
            <>
              <button className="btn" onClick={reveal}>Show answer</button>
              <button className="btn" onClick={next}>Skip</button>
            </>
          )}
        </div>
        <button className="btn subtle" onClick={onExit}>{exitLabel}</button>
      </aside>
    </div>
  )
}
