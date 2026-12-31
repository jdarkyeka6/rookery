// The Puzzles and Stats pages, both built from what is saved in this browser.
import { useMemo, useState } from 'react'
import { BOTS } from './bots'
import { Face } from './Face'
import { recordPuzzle, START_RATING, useProfile } from './store'
import { Trainer } from './Trainer'

export function Puzzles() {
  const { puzzles } = useProfile()
  const [session, setSession] = useState<typeof puzzles | null>(null)
  const unsolved = puzzles.filter((p) => p.solved === 0)

  // Unsolved ones first, then the ones you have got wrong most.
  const queue = useMemo(
    () => [...puzzles].sort((a, b) => a.solved - b.solved || b.failed - a.failed).slice(0, 12),
    [puzzles],
  )

  if (session) {
    return (
      <Trainer
        title="Your puzzles"
        drills={session}
        onResult={(d, solved) => recordPuzzle(d.id, solved)}
        onExit={() => setSession(null)}
        exitLabel="Back to puzzles"
      />
    )
  }

  return (
    <div className="page">
      <h1>Puzzles from your own games</h1>
      <p className="muted lead">
        Every time you review one of your games, the moments where you went wrong are saved here as puzzles, so you can
        try them again until you find the better move.
      </p>
      {puzzles.length === 0 ? (
        <div className="empty-box">
          No puzzles yet. Play a bot, then press “Review this game”, and your mistakes will show up here.
        </div>
      ) : (
        <>
          <div className="tiles">
            <div className="tile"><b>{puzzles.length}</b><span>puzzles</span></div>
            <div className="tile"><b>{unsolved.length}</b><span>still to solve</span></div>
            <div className="tile"><b>{puzzles.length - unsolved.length}</b><span>solved</span></div>
          </div>
          <button className="btn primary big narrow" onClick={() => setSession(queue)}>
            {unsolved.length ? `Solve ${queue.length} puzzle${queue.length === 1 ? '' : 's'}` : 'Practise them again'}
          </button>
        </>
      )}
    </div>
  )
}

export function Stats() {
  const { rating, games } = useProfile()
  const rated = games.filter((g) => g.rated)
  const tally = (list: typeof games) => ({
    win: list.filter((g) => g.result === 'win').length,
    draw: list.filter((g) => g.result === 'draw').length,
    loss: list.filter((g) => g.result === 'loss').length,
  })
  const all = tally(games)
  const reviewed = games.filter((g) => g.accuracy !== undefined)
  const accuracy = reviewed.length ? reviewed.reduce((a, g) => a + g.accuracy!, 0) / reviewed.length : null
  const slips = reviewed.reduce(
    (a, g) => ({
      inaccuracy: a.inaccuracy + (g.slips?.inaccuracy ?? 0),
      mistake: a.mistake + (g.slips?.mistake ?? 0),
      blunder: a.blunder + (g.slips?.blunder ?? 0),
    }),
    { inaccuracy: 0, mistake: 0, blunder: 0 },
  )
  const perGame = (n: number) => (reviewed.length ? (n / reviewed.length).toFixed(1) : '–')
  const byBot = BOTS.map((bot) => ({ bot, ...tally(games.filter((g) => g.botId === bot.id)) })).filter(
    (r) => r.win + r.draw + r.loss > 0,
  )
  const points = [START_RATING, ...rated.map((g) => g.ratingAfter)]

  return (
    <div className="page">
      <h1>Your stats</h1>
      <p className="muted lead">
        Your rating moves when you play a bot without hints or take-backs. Everything here is saved in this browser only.
      </p>
      <div className="tiles">
        <div className="tile accent"><b>{rating}</b><span>rating</span></div>
        <div className="tile"><b>{games.length}</b><span>games</span></div>
        <div className="tile"><b>{all.win} / {all.draw} / {all.loss}</b><span>won / drawn / lost</span></div>
        <div className="tile"><b>{accuracy === null ? '–' : accuracy.toFixed(1)}</b><span>average accuracy</span></div>
      </div>

      {games.length === 0 ? (
        <div className="empty-box">Play a bot and your results will start filling in here.</div>
      ) : (
        <>
          <h2>Rating over time</h2>
          {points.length < 2 ? (
            <p className="muted">No rated games yet.</p>
          ) : (
            <RatingLine points={points} />
          )}

          <h2>Where your games go wrong</h2>
          {reviewed.length === 0 ? (
            <p className="muted">Review a game to see this.</p>
          ) : (
            <div className="tiles">
              <div className="tile"><b>{perGame(slips.blunder)}</b><span>blunders a game</span></div>
              <div className="tile"><b>{perGame(slips.mistake)}</b><span>mistakes a game</span></div>
              <div className="tile"><b>{perGame(slips.inaccuracy)}</b><span>inaccuracies a game</span></div>
            </div>
          )}

          <h2>Against each bot</h2>
          <table className="table">
            <thead>
              <tr><th>Bot</th><th>Won</th><th>Drawn</th><th>Lost</th></tr>
            </thead>
            <tbody>
              {byBot.map(({ bot, win, draw, loss }) => (
                <tr key={bot.id}>
                  <td><Face traits={bot.face} id={`${bot.id}-stat`} size={28} /> {bot.name} <span className="muted">{bot.elo}</span></td>
                  <td>{win}</td><td>{draw}</td><td>{loss}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  )
}

function RatingLine({ points }: { points: number[] }) {
  const W = 600
  const H = 120
  const lo = Math.min(...points) - 20
  const hi = Math.max(...points) + 20
  const x = (i: number) => (i / (points.length - 1)) * W
  const y = (v: number) => H - ((v - lo) / (hi - lo)) * H
  const d = points.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  return (
    <div className="rating-line">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Rating after each rated game">
        <path d={d} fill="none" stroke="#e8b04a" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="rating-range muted">
        <span>Started at {points[0]}</span>
        <span>Lowest {Math.min(...points)} · highest {Math.max(...points)}</span>
        <span>Now {points[points.length - 1]}</span>
      </div>
    </div>
  )
}
