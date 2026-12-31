import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Board } from './Board'
import { getEngine, getMaxEngine, maxEngineSupported, winPct, type Engine } from './engine'
import { analyseGame, CLASS_META, CLASS_ORDER, type Review } from './review'
import { MoveList, type GameRecord } from './shared'
import { addPuzzles, recordReview, setSetting, useProfile } from './store'
import { Trainer, type Drill } from './Trainer'

const DEPTHS = [
  { depth: 10, label: 'Fast' },
  { depth: 14, label: 'Standard' },
  { depth: 18, label: 'Deep' },
]

export function ReviewView({ game, onBack }: { game: GameRecord; onBack: () => void }) {
  const { moves, startFen } = useMemo(() => {
    const chess = new Chess()
    chess.loadPgn(game.pgn)
    const history = chess.history({ verbose: true })
    return { moves: history, startFen: history[0]?.before ?? chess.fen() }
  }, [game.pgn])

  const [depth, setDepth] = useState(14)
  const [ply, setPly] = useState(0)
  const [review, setReview] = useState<Review | null>(null)
  const [progress, setProgress] = useState(0)
  const [training, setTraining] = useState(false)
  const [engineName, setEngineName] = useState('')
  const useFull = useProfile().settings.fullEngineReview && maxEngineSupported()

  useEffect(() => {
    const signal = { cancelled: false }
    let engine: Engine | null = null
    setReview(null)
    setProgress(0)
    setEngineName(useFull ? 'Loading the full engine…' : '')
    ;(async () => {
      if (useFull) {
        const max = await getMaxEngine()
        engine = max.engine
        if (!signal.cancelled) setEngineName(max.label)
      } else {
        engine = getEngine()
      }
      if (signal.cancelled) return
      const r = await analyseGame(
        engine, startFen, moves, depth, (done, total) => !signal.cancelled && setProgress(done / total), signal,
      )
      if (r) setReview(r)
    })()
    return () => {
      signal.cancelled = true
      engine?.stop()
    }
  }, [startFen, moves, depth, useFull])

  // The moves worth practising: clear errors, by you if we know which side you were.
  const drills = useMemo<Drill[]>(() => {
    if (!review) return []
    return review.moves
      .filter((r) => r.loss >= 10 && r.good.length > 0 && r.bestSan)
      .filter((r) => !game.playerColor || r.move.color === game.playerColor)
      .map((r, i) => ({
        id: `${game.id}-${i}-${r.move.san}`,
        fen: r.move.before,
        good: r.good,
        bestSan: r.bestSan!,
        playedSan: r.move.san,
        reason: r.reason,
      }))
  }, [review, game.id, game.playerColor])

  // A reviewed game of your own feeds your stats and your puzzle collection.
  useEffect(() => {
    if (!review || !game.playerColor) return
    const side = game.playerColor === 'w' ? review.white : review.black
    const { inaccuracy, mistake, blunder } = side.counts
    recordReview(game.id, side.accuracy, { inaccuracy, mistake, blunder })
    const mine = review.moves.filter((r) => r.move.color === game.playerColor)
    addPuzzles(
      drills
        // Skip positions that were already lost: there is nothing useful to find in them.
        .filter((d) => (mine.find((r) => r.move.before === d.fen)?.winBefore ?? 0) >= 20)
        .map((d) => ({ ...d, gameId: game.id, date: game.date })),
    )
  }, [review, drills, game.id, game.date, game.playerColor])

  useEffect(() => {
    if (training) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1))
      else if (e.key === 'ArrowRight') setPly((p) => Math.min(moves.length, p + 1))
      else if (e.key === 'ArrowUp') setPly(0)
      else if (e.key === 'ArrowDown') setPly(moves.length)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [moves.length, training])

  // Swipe across the board to step through the game on touch screens.
  const swipeStart = useRef<{ x: number; y: number } | null>(null)
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0]
    swipeStart.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null
  }
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = swipeStart.current
    swipeStart.current = null
    if (!start) return
    const t = e.changedTouches[0]
    const dx = t.clientX - start.x
    const dy = t.clientY - start.y
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    setPly((p) => (dx < 0 ? Math.min(moves.length, p + 1) : Math.max(0, p - 1)))
  }

  const current = ply > 0 ? moves[ply - 1] : undefined
  const reviewed = ply > 0 ? review?.moves[ply - 1] : undefined
  const meta = reviewed && CLASS_META[reviewed.cls]
  const position = review?.positions[ply]
  const orientation = game.playerColor ?? 'w'
  const whitePct = position ? winPct(position.score) : 50

  const bestUci = review && ply > 0 ? review.positions[ply - 1].best : undefined
  const arrows =
    reviewed?.bestSan && bestUci
      ? [{ startSquare: bestUci.slice(0, 2), endSquare: bestUci.slice(2, 4), color: '#86c05a' }]
      : []

  if (training) {
    return (
      <Trainer
        title="Practise your mistakes"
        drills={drills}
        onExit={() => setTraining(false)}
        exitLabel="Back to the review"
      />
    )
  }

  return (
    <div className="stage">
      <div className="board-col with-bar">
        <div className={`evalbar ${orientation === 'b' ? 'flip' : ''}`} title="Engine evaluation">
          <div className="evalbar-white" style={{ height: `${whitePct}%` }} />
          <span className="evalbar-label">{position?.label ?? '…'}</span>
        </div>
        <div className="board-stack" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          <div className="player-strip"><strong>{orientation === 'w' ? game.black : game.white}</strong></div>
          <Board
            fen={current?.after ?? startFen}
            orientation={orientation}
            lastMove={current}
            lastMoveColor={meta?.color}
            arrows={arrows}
            badge={current && meta ? { square: current.to, color: meta.color, symbol: meta.symbol } : undefined}
          />
          <div className="player-strip"><strong>{orientation === 'w' ? game.white : game.black}</strong></div>
        </div>
      </div>

      <aside className="panel">
        <div className="panel-head">
          <span>Game review</span>
          <span className="muted">{game.result}</span>
        </div>

        {!review ? (
          <div className="progress">
            <div className="progress-label">Analysing… {Math.round(progress * 100)}%</div>
            <div className="progress-track"><div style={{ width: `${progress * 100}%` }} /></div>
          </div>
        ) : (
          <>
            <div className="accuracy">
              <div className="acc-card light">
                <span>{game.white}</span>
                <b>{review.white.accuracy.toFixed(1)}</b>
              </div>
              <div className="acc-card dark">
                <span>{game.black}</span>
                <b>{review.black.accuracy.toFixed(1)}</b>
              </div>
            </div>
            <div className="counts">
              {CLASS_ORDER.map((c) => (
                <div className="count-row" key={c}>
                  <span>{review.white.counts[c]}</span>
                  <span className="count-name">
                    <i style={{ background: CLASS_META[c].color }}>{CLASS_META[c].symbol}</i>
                    {CLASS_META[c].label}
                  </span>
                  <span>{review.black.counts[c]}</span>
                </div>
              ))}
            </div>
            <EvalGraph review={review} ply={ply} onSelect={setPly} />
            {drills.length > 0 && (
              <button className="btn primary" onClick={() => setTraining(true)}>
                Practise {game.playerColor ? 'your' : 'the'} {drills.length} mistake{drills.length === 1 ? '' : 's'}
              </button>
            )}
          </>
        )}

        <div className="controls nav">
          <button className="btn" onClick={() => setPly(0)} aria-label="First move">⏮</button>
          <button className="btn" onClick={() => setPly((p) => Math.max(0, p - 1))} aria-label="Previous move">◀</button>
          <button className="btn" onClick={() => setPly((p) => Math.min(moves.length, p + 1))} aria-label="Next move">▶</button>
          <button className="btn" onClick={() => setPly(moves.length)} aria-label="Last move">⏭</button>
        </div>

        <div className="comment" style={{ borderColor: meta?.color ?? 'var(--line)' }}>
          {reviewed && meta ? (
            <>
              <div className="comment-title" style={{ color: meta.color }}>
                <i style={{ background: meta.color }}>{meta.symbol}</i> {meta.label}
              </div>
              <p>{reviewed.comment}</p>
              {reviewed.bestSan && reviewed.bestLine.length > 0 && (
                <p className="muted line">Best line: {reviewed.bestLine.join(' ')}</p>
              )}
            </>
          ) : (
            <p className="muted">
              {ply === 0 ? 'Step through the game with the buttons, the arrow keys, or by swiping across the board.' : 'Waiting for analysis…'}
            </p>
          )}
        </div>

        <MoveList moves={moves} ply={ply} onSelect={setPly} reviewed={review?.moves} />

        <div className="controls">
          <label className="depth">
            Depth
            <select value={depth} onChange={(e) => setDepth(Number(e.target.value))}>
              {DEPTHS.map((d) => (
                <option key={d.depth} value={d.depth}>{d.label} ({d.depth})</option>
              ))}
            </select>
          </label>
          <button className="btn" onClick={onBack}>Back</button>
        </div>
        {maxEngineSupported() && (
          <label className="check">
            <input
              type="checkbox"
              checked={useFull}
              onChange={(e) => setSetting('fullEngineReview', e.target.checked)}
            />
            <span>
              Use the full engine
              <small>{engineName || 'Stronger and faster on this machine. About 95 MB the first time.'}</small>
            </span>
          </label>
        )}
      </aside>
    </div>
  )
}

function EvalGraph({ review, ply, onSelect }: { review: Review; ply: number; onSelect: (ply: number) => void }) {
  const W = 320
  const H = 70
  const n = review.positions.length - 1
  const x = (i: number) => (n === 0 ? 0 : (i / n) * W)
  const y = (i: number) => H - (winPct(review.positions[i].score) / 100) * H
  const path = review.positions.map((_, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(i).toFixed(1)}`).join(' ')

  return (
    <svg
      className="graph"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      onClick={(e) => {
        const box = e.currentTarget.getBoundingClientRect()
        onSelect(Math.round(((e.clientX - box.left) / box.width) * n))
      }}
    >
      <path d={`${path} L${W},${H} L0,${H} Z`} fill="#ebe4d2" />
      <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="#8a8f99" strokeWidth="0.5" strokeDasharray="3 3" />
      {review.moves.map((m, i) =>
        ['blunder', 'mistake', 'brilliant', 'great'].includes(m.cls) ? (
          <circle key={i} cx={x(i + 1)} cy={y(i + 1)} r="2.6" fill={CLASS_META[m.cls].color} />
        ) : null,
      )}
      <line x1={x(ply)} x2={x(ply)} y1="0" y2={H} stroke="#e8b04a" strokeWidth="1.5" />
    </svg>
  )
}
