import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Board, type BoardArrow, type Premove } from './Board'
import { pickBotMove, type Bot, type TimeControl } from './bots'
import { getEngine, getMaxEngine, maxEngineSupported } from './engine'
import { Face } from './Face'
import { Avatar, MoveList, saveGame, type GameRecord } from './shared'
import { playSound, soundForMove } from './sound'
import { recordGame } from './store'

type Props = {
  bot: Bot
  color: 'w' | 'b'
  time: TimeControl | null
  onExit: () => void
  onReview: (game: GameRecord) => void
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function formatClock(ms: number) {
  const t = Math.max(0, ms)
  const m = Math.floor(t / 60000)
  const s = Math.floor((t % 60000) / 1000)
  if (t < 20000) return `${m}:${String(s).padStart(2, '0')}.${Math.floor((t % 1000) / 100)}`
  return `${m}:${String(s).padStart(2, '0')}`
}

function Clock({ ms, active }: { ms: number; active: boolean }) {
  return <span className={`clock${active ? ' active' : ''}${ms < 20000 ? ' low' : ''}`}>{formatClock(ms)}</span>
}

export function PlayView({ bot, color, time, onExit, onReview }: Props) {
  const chess = useRef(new Chess()).current
  const gameId = useRef(`${Date.now()}`).current
  const [version, setVersion] = useState(0)
  const [thinking, setThinking] = useState(false)
  const [resigned, setResigned] = useState(false)
  const [hint, setHint] = useState<BoardArrow | null>(null)
  const [record, setRecord] = useState<GameRecord | null>(null)
  // Remaining time in milliseconds. The ref is the source of truth; state mirrors it for display.
  const remaining = useRef({ w: (time?.base ?? 0) * 1000, b: (time?.base ?? 0) * 1000 })
  const [clock, setClock] = useState(remaining.current)
  const [flagged, setFlagged] = useState<'w' | 'b' | null>(null)
  const [say, setSay] = useState(bot.lines.greet)
  const [flipped, setFlipped] = useState(false)
  const [premove, setPremove] = useState<Premove | null>(null)
  // Hints and take-backs are allowed, but a game that used one does not change your rating.
  const assisted = useRef(false)
  const [ratingChange, setRatingChange] = useState<{ delta: number; rated: boolean } | null>(null)
  // The top bot runs on the big engine, which has to download before the game can start.
  const usesMaxEngine = bot.elo >= 3000
  const [engineLabel, setEngineLabel] = useState<string | null>(usesMaxEngine ? null : '')
  const engineReady = engineLabel !== null
  useEffect(() => {
    if (!usesMaxEngine) return
    let stale = false
    getMaxEngine().then((max) => !stale && setEngineLabel(max.label))
    return () => {
      stale = true
    }
  }, [usesMaxEngine])

  const fen = chess.fen()
  const moves = useMemo(() => chess.history({ verbose: true }), [chess, version])
  const over = resigned || flagged !== null || chess.isGameOver()
  const botColor = color === 'w' ? 'b' : 'w'

  const outcome = useMemo(() => {
    if (flagged) {
      return {
        result: flagged === 'w' ? '0-1' : '1-0',
        text: flagged === color ? `You ran out of time. ${bot.name} wins.` : `${bot.name} ran out of time. You win!`,
      }
    }
    if (resigned) return { result: color === 'w' ? '0-1' : '1-0', text: `You resigned. ${bot.name} wins.` }
    if (chess.isCheckmate()) {
      const youWon = chess.turn() !== color
      return {
        result: chess.turn() === 'w' ? '0-1' : '1-0',
        text: youWon ? `Checkmate. You beat ${bot.name}!` : `Checkmate. ${bot.name} wins.`,
      }
    }
    if (chess.isStalemate()) return { result: '1/2-1/2', text: 'Draw by stalemate.' }
    if (chess.isThreefoldRepetition()) return { result: '1/2-1/2', text: 'Draw by repetition.' }
    if (chess.isInsufficientMaterial()) return { result: '1/2-1/2', text: 'Draw by insufficient material.' }
    if (chess.isDraw()) return { result: '1/2-1/2', text: 'Draw by the fifty-move rule.' }
    return null
  }, [chess, version, resigned, flagged, color, bot.name])

  // The bot reacts in character to what just happened on the board.
  useEffect(() => {
    if (outcome) {
      const draw = outcome.result === '1/2-1/2'
      const botWon = outcome.result === (botColor === 'w' ? '1-0' : '0-1')
      setSay(draw ? bot.lines.draw : botWon ? bot.lines.win : bot.lines.lose)
      return
    }
    const last = moves[moves.length - 1]
    if (!last) return
    if (last.color === botColor) {
      if (last.san.includes('+')) setSay(bot.lines.check)
      else if (last.captured) setSay(bot.lines.takes)
    } else if (last.captured && last.captured !== 'p') {
      setSay(bot.lines.loses)
    }
  }, [moves, outcome, bot, botColor])

  // Bot's turn: ask the engine, then play the move after a short human-feeling pause.
  useEffect(() => {
    if (over || !engineReady || chess.turn() !== botColor) return
    let stale = false
    setThinking(true)
    const started = Date.now()
    // With a clock the top bot budgets its time; without one it takes three seconds a move.
    const thinkMs = time ? Math.max(300, Math.min(3000, remaining.current[botColor] / 40)) : 3000
    const history = chess.history()
    const prev = chess.history({ verbose: true }).at(-1)
    pickBotMove(chess.fen(), bot, { thinkMs, history }).then(async ({ move: uci, feel }) => {
      // Take about as long as a person would: fast on forced, memorised and obvious moves,
      // slow on hard ones, and quicker across the board when the clock is short.
      const budget = time ? Math.max(500, Math.min(5000, remaining.current[botColor] / 50)) : 1800
      const pace = { instant: 0.15, quick: 0.4, normal: 1, long: 1.8 }[feel]
      let wait = budget * pace * (0.6 + Math.random() * 0.8)
      if (history.length < 10) wait *= 0.5
      if (prev?.captured && uci.slice(2, 4) === prev.to) wait = Math.min(wait, 600)
      if (bot.elo >= 3000) wait = 0
      await sleep(Math.max(350, wait) - (Date.now() - started))
      if (stale || !uci) return
      chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
      addIncrement(botColor)
      setThinking(false)
      setVersion((v) => v + 1)
    })
    return () => {
      stale = true
      setThinking(false)
    }
  }, [version, over, engineReady, bot.elo, botColor, chess])

  // A queued move is played the moment it becomes legal, and dropped if it is not.
  useEffect(() => {
    if (!premove || over || chess.turn() !== color) return
    setPremove(null)
    playMove(premove.from, premove.to, 'q')
  }, [version, premove, over, color, chess])

  // Sounds for every move, and a warning when your clock gets short.
  useEffect(() => {
    const m = moves[moves.length - 1]
    if (m) playSound(soundForMove(m.san, !!m.captured))
  }, [moves])
  const lowTime = !!time && clock[color] < 10000 && clock[color] > 0
  useEffect(() => {
    if (lowTime) playSound('low')
  }, [lowTime])
  const finished = flagged !== null || resigned
  useEffect(() => {
    if (finished) playSound('end')
  }, [finished])

  // Run the clock of whoever is to move. It starts once White has made the first move.
  const started = moves.length > 0
  useEffect(() => {
    if (!time || over || !started) return
    let last = Date.now()
    const timer = setInterval(() => {
      const now = Date.now()
      const side = chess.turn()
      const left = remaining.current[side] - (now - last)
      last = now
      remaining.current = { ...remaining.current, [side]: Math.max(0, left) }
      setClock(remaining.current)
      if (left <= 0) setFlagged(side)
    }, 100)
    return () => clearInterval(timer)
  }, [time, over, started, chess])

  // Save the finished game so it can be reviewed now or later.
  useEffect(() => {
    if (!outcome || moves.length === 0) return
    const white = color === 'w' ? 'You' : `${bot.name} (${bot.elo})`
    const black = color === 'b' ? 'You' : `${bot.name} (${bot.elo})`
    chess.setHeader('White', white)
    chess.setHeader('Black', black)
    chess.setHeader('Result', outcome.result)
    const game: GameRecord = {
      id: gameId,
      date: new Date().toISOString(),
      pgn: chess.pgn(),
      white,
      black,
      result: outcome.result,
      playerColor: color,
    }
    saveGame(game)
    setRecord(game)
    const youWon = outcome.result === (color === 'w' ? '1-0' : '0-1')
    const rated = !assisted.current
    const delta = recordGame({
      id: gameId,
      date: game.date,
      botId: bot.id,
      botName: bot.name,
      botElo: bot.elo,
      result: outcome.result === '1/2-1/2' ? 'draw' : youWon ? 'win' : 'loss',
      rated,
    })
    setRatingChange({ delta, rated })
  }, [outcome, moves.length, chess, color, bot, gameId])

  const addIncrement = (side: 'w' | 'b') => {
    if (!time?.inc) return
    remaining.current = { ...remaining.current, [side]: remaining.current[side] + time.inc * 1000 }
    setClock(remaining.current)
  }

  const playMove = (from: string, to: string, promotion?: string) => {
    try {
      chess.move({ from, to, promotion })
    } catch {
      return
    }
    addIncrement(color)
    setHint(null)
    setVersion((v) => v + 1)
  }

  const takeBack = () => {
    if (thinking || over) return
    assisted.current = true
    setPremove(null)
    chess.undo()
    if (chess.turn() !== color) chess.undo()
    setHint(null)
    setVersion((v) => v + 1)
  }

  const showHint = async () => {
    if (over || chess.turn() !== color) return
    assisted.current = true
    const { bestmove } = await getEngine().search(fen, { depth: 12 })
    if (chess.fen() === fen && bestmove) {
      setHint({ startSquare: bestmove.slice(0, 2), endSquare: bestmove.slice(2, 4), color: '#86c05a' })
    }
  }

  const last = moves[moves.length - 1]
  const yourTurn = !over && chess.turn() === color

  return (
    <div className="stage">
      <div className="board-col">
        <div className="player-strip">
          <Face traits={bot.face} id={`${bot.id}-play`} size={44} />
          <div className="who">
            <div>
              <strong>{bot.name}</strong> <span className="muted">{bot.elo}</span>
              {thinking && <span className="thinking"> · thinking…</span>}
            </div>
            <div className="say" key={say}>“{say}”</div>
          </div>
          {time && <Clock ms={clock[botColor]} active={!over && started && chess.turn() === botColor} />}
        </div>
        <Board
          fen={fen}
          orientation={flipped ? botColor : color}
          movable={over || !engineReady ? undefined : color}
          onMove={playMove}
          onPremove={setPremove}
          premove={premove}
          lastMove={last}
          arrows={hint ? [hint] : []}
        />
        <div className="player-strip">
          <Avatar name="You" hue={40} size={36} />
          <strong>You</strong>
          {yourTurn && <span className="thinking">your move</span>}
          {time && <Clock ms={clock[color]} active={!over && started && chess.turn() === color} />}
        </div>
      </div>

      <aside className="panel">
        <div className="panel-head">
          <span>vs {bot.name}</span>
          <span className="muted">{bot.tier} · {bot.elo}{time ? ` · ${time.label}` : ''}</span>
        </div>

        {usesMaxEngine && !engineReady && (
          <div className="loading-engine">
            <strong>Loading {bot.name}'s full engine…</strong>
            <span>About 95 MB the first time, then it is cached.</span>
            <div className="progress-track indeterminate"><div /></div>
          </div>
        )}
        {usesMaxEngine && engineLabel && (
          <div className="engine-label">
            {engineLabel}
            {!maxEngineSupported() && ' (this browser cannot run the full engine)'}
          </div>
        )}

        {outcome && (
          <div className="result">
            <div className="result-text">{outcome.text}</div>
            {ratingChange && (
              <div className="rating-change">
                {ratingChange.rated
                  ? `Your rating: ${ratingChange.delta >= 0 ? '+' : ''}${ratingChange.delta}`
                  : 'Unrated: you used a hint or a take-back.'}
              </div>
            )}
            <button className="btn primary" disabled={!record} onClick={() => record && onReview(record)}>
              Review this game — free
            </button>
            <button className="btn" onClick={onExit}>New game</button>
          </div>
        )}

        <MoveList moves={moves} ply={moves.length} />

        {!outcome && (
          <div className="controls">
            <button className="btn" onClick={showHint} disabled={!yourTurn}>Hint</button>
            <button className="btn" onClick={takeBack} disabled={thinking || moves.length < (color === 'w' ? 1 : 2)}>
              Take back
            </button>
            <button className="btn danger" onClick={() => (moves.length ? setResigned(true) : onExit())}>
              {moves.length ? 'Resign' : 'Leave'}
            </button>
          </div>
        )}
        <button className="btn subtle" onClick={() => setFlipped((f) => !f)}>Flip board</button>
      </aside>
    </div>
  )
}
