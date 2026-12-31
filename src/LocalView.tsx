import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Board } from './Board'
import { MoveList, saveGame, type GameRecord } from './shared'
import { playSound, soundForMove } from './sound'

/** Two people sharing one screen, taking turns. */
export function LocalView({ onExit, onReview }: { onExit: () => void; onReview: (game: GameRecord) => void }) {
  const chess = useRef(new Chess()).current
  const gameId = useRef(`local-${Date.now()}`).current
  const [version, setVersion] = useState(0)
  const [resigned, setResigned] = useState<'w' | 'b' | null>(null)
  const [turnBoard, setTurnBoard] = useState(true)
  const [record, setRecord] = useState<GameRecord | null>(null)

  const moves = useMemo(() => chess.history({ verbose: true }), [chess, version])
  const turn = chess.turn()
  const name = (c: 'w' | 'b') => (c === 'w' ? 'White' : 'Black')

  const outcome = useMemo(() => {
    if (resigned) return { result: resigned === 'w' ? '0-1' : '1-0', text: `${name(resigned)} resigned.` }
    if (chess.isCheckmate()) {
      return { result: chess.turn() === 'w' ? '0-1' : '1-0', text: `Checkmate. ${name(chess.turn() === 'w' ? 'b' : 'w')} wins.` }
    }
    if (chess.isStalemate()) return { result: '1/2-1/2', text: 'Draw by stalemate.' }
    if (chess.isThreefoldRepetition()) return { result: '1/2-1/2', text: 'Draw by repetition.' }
    if (chess.isInsufficientMaterial()) return { result: '1/2-1/2', text: 'Draw by insufficient material.' }
    if (chess.isDraw()) return { result: '1/2-1/2', text: 'Draw by the fifty-move rule.' }
    return null
  }, [chess, version, resigned])

  useEffect(() => {
    const m = moves[moves.length - 1]
    if (m) playSound(soundForMove(m.san, !!m.captured))
  }, [moves])

  useEffect(() => {
    if (!outcome || moves.length === 0) return
    chess.setHeader('White', 'White')
    chess.setHeader('Black', 'Black')
    chess.setHeader('Result', outcome.result)
    const game: GameRecord = {
      id: gameId, date: new Date().toISOString(), pgn: chess.pgn(), white: 'White', black: 'Black', result: outcome.result,
    }
    saveGame(game)
    setRecord(game)
  }, [outcome, moves.length, chess, gameId])

  const playMove = (from: string, to: string, promotion?: string) => {
    try {
      chess.move({ from, to, promotion })
    } catch {
      return
    }
    setVersion((v) => v + 1)
  }

  const orientation = turnBoard ? turn : 'w'
  const top = orientation === 'w' ? 'b' : 'w'

  return (
    <div className="stage">
      <div className="board-col">
        <div className="player-strip">
          <strong>{name(top)}</strong>
          {!outcome && turn === top && <span className="thinking">to move</span>}
        </div>
        <Board
          fen={chess.fen()}
          orientation={orientation}
          movable={outcome ? undefined : turn}
          onMove={playMove}
          lastMove={moves[moves.length - 1]}
        />
        <div className="player-strip">
          <strong>{name(orientation)}</strong>
          {!outcome && turn === orientation && <span className="thinking">to move</span>}
        </div>
      </div>

      <aside className="panel">
        <div className="panel-head">
          <span>Two players</span>
          <span className="muted">one screen</span>
        </div>
        {outcome && (
          <div className="result">
            <div className="result-text">{outcome.text}</div>
            <button className="btn primary" disabled={!record} onClick={() => record && onReview(record)}>
              Review this game — free
            </button>
            <button className="btn" onClick={onExit}>Done</button>
          </div>
        )}
        <MoveList moves={moves} ply={moves.length} />
        {!outcome && (
          <div className="controls">
            <button
              className="btn"
              disabled={moves.length === 0}
              onClick={() => { chess.undo(); setVersion((v) => v + 1) }}
            >
              Take back
            </button>
            <button className="btn danger" onClick={() => (moves.length ? setResigned(turn) : onExit())}>
              {moves.length ? `${name(turn)} resigns` : 'Leave'}
            </button>
          </div>
        )}
        <label className="check">
          <input type="checkbox" checked={turnBoard} onChange={(e) => setTurnBoard(e.target.checked)} />
          <span>Turn the board to face whoever is moving</span>
        </label>
      </aside>
    </div>
  )
}
