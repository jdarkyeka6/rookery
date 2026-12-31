import { useState } from 'react'
import { Chess } from 'chess.js'
import { BOTS, TIME_CONTROLS, type Bot, type TimeControl } from './bots'
import { PlayView } from './PlayView'
import { ReviewView } from './ReviewView'
import { Face } from './Face'
import { loadGames, type GameRecord } from './shared'
import { LocalView } from './LocalView'
import { Puzzles, Stats } from './Pages'
import { setSetting, THEMES, useProfile, type Profile, type ThemeId } from './store'

/** The first six bots are always open; after that you beat one to open the next. */
const FREE_BOTS = 6
function isUnlocked(index: number, profile: Profile) {
  if (index < FREE_BOTS || profile.settings.unlockAll) return true
  const previous = BOTS[index - 1]
  return profile.games.some((g) => g.botId === previous.id && g.result === 'win')
}

type View =
  | { name: 'lobby' }
  | { name: 'play'; bot: Bot; color: 'w' | 'b'; time: TimeControl | null; key: number }
  | { name: 'library' }
  | { name: 'local'; key: number }
  | { name: 'puzzles' }
  | { name: 'stats' }
  | { name: 'review'; game: GameRecord }

export default function App() {
  const [view, setView] = useState<View>({ name: 'lobby' })
  const tab =
    view.name === 'lobby' || view.name === 'play' || view.name === 'local'
      ? 'play'
      : view.name === 'puzzles' || view.name === 'stats'
        ? view.name
        : 'review'
  const profile = useProfile()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const unsolved = profile.puzzles.filter((p) => p.solved === 0).length

  return (
    <div className="app">
      <header className="topbar">
        <button className="logo" onClick={() => setView({ name: 'lobby' })}>
          <span className="logo-mark">♜</span> Rookery
        </button>
        <nav>
          <button className={tab === 'play' ? 'on' : ''} onClick={() => setView({ name: 'lobby' })}>Play</button>
          <button className={tab === 'puzzles' ? 'on' : ''} onClick={() => setView({ name: 'puzzles' })}>
            Puzzles{unsolved > 0 && <span className="count">{unsolved}</span>}
          </button>
          <button className={tab === 'review' ? 'on' : ''} onClick={() => setView({ name: 'library' })}>Review</button>
          <button className={tab === 'stats' ? 'on' : ''} onClick={() => setView({ name: 'stats' })}>Stats</button>
        </nav>
        <span className="pill">Unlimited free review</span>
        <button className="rating-chip" onClick={() => setView({ name: 'stats' })} title="Your rating">
          {profile.rating}
        </button>
        <button
          className="icon-btn"
          aria-label="Settings"
          aria-expanded={settingsOpen}
          onClick={() => setSettingsOpen((o) => !o)}
        >
          ⚙
        </button>
        {settingsOpen && (
          <div className="settings">
            <div className="settings-label">Board</div>
            <div className="swatches">
              {(Object.keys(THEMES) as ThemeId[]).map((id) => (
                <button
                  key={id}
                  className={profile.settings.theme === id ? 'on' : ''}
                  onClick={() => setSetting('theme', id)}
                  title={THEMES[id].name}
                  aria-label={`${THEMES[id].name} board`}
                  style={{ background: `linear-gradient(135deg, ${THEMES[id].light} 50%, ${THEMES[id].dark} 50%)` }}
                />
              ))}
            </div>
            <label className="check">
              <input type="checkbox" checked={profile.settings.sound} onChange={(e) => setSetting('sound', e.target.checked)} />
              <span>Sound</span>
            </label>
            <label className="check">
              <input type="checkbox" checked={profile.settings.unlockAll} onChange={(e) => setSetting('unlockAll', e.target.checked)} />
              <span>Unlock every bot</span>
            </label>
          </div>
        )}
      </header>

      <main>
        {view.name === 'lobby' && (
          <Lobby
            onStart={(bot, color, time) => setView({ name: 'play', bot, color, time, key: Date.now() })}
            onLocal={() => setView({ name: 'local', key: Date.now() })}
          />
        )}
        {view.name === 'play' && (
          <PlayView
            key={view.key}
            bot={view.bot}
            color={view.color}
            time={view.time}
            onExit={() => setView({ name: 'lobby' })}
            onReview={(game) => setView({ name: 'review', game })}
          />
        )}
        {view.name === 'local' && (
          <LocalView
            key={view.key}
            onExit={() => setView({ name: 'lobby' })}
            onReview={(game) => setView({ name: 'review', game })}
          />
        )}
        {view.name === 'puzzles' && <Puzzles />}
        {view.name === 'stats' && <Stats />}
        {view.name === 'library' && <Library onOpen={(game) => setView({ name: 'review', game })} />}
        {view.name === 'review' && (
          <ReviewView key={view.game.id} game={view.game} onBack={() => setView({ name: 'library' })} />
        )}
      </main>
    </div>
  )
}

function Lobby({
  onStart,
  onLocal,
}: {
  onStart: (bot: Bot, color: 'w' | 'b', time: TimeControl | null) => void
  onLocal: () => void
}) {
  const profile = useProfile()
  const [botId, setBotId] = useState('ines')
  const [side, setSide] = useState<'w' | 'b' | 'random'>('w')
  const [time, setTime] = useState<TimeControl | null>(TIME_CONTROLS[4])
  const bot = BOTS.find((b) => b.id === botId)!
  const botIndex = BOTS.indexOf(bot)
  const open = isUnlocked(botIndex, profile)

  return (
    <div className="lobby">
      <section>
        <h1>Pick your opponent</h1>
        <p className="muted lead">
          Fifteen bots from 100 to 3000 Elo. Beat one to unlock the next. Every game can be reviewed move by move, as
          often as you like.
        </p>
        <div className="bot-grid">
          {BOTS.map((b, i) => {
            const unlocked = isUnlocked(i, profile)
            const beaten = profile.games.some((g) => g.botId === b.id && g.result === 'win')
            return (
              <button
                key={b.id}
                className={`bot${b.id === botId ? ' on' : ''}${unlocked ? '' : ' locked'}`}
                onClick={() => setBotId(b.id)}
              >
                <Face traits={b.face} id={b.id} size={56} />
                <span className="bot-name">{b.name}</span>
                <span className="bot-elo">{b.elo}</span>
                {!unlocked && <span className="bot-flag" aria-label="Locked">🔒</span>}
                {beaten && <span className="bot-flag won" aria-label="Beaten">✓</span>}
              </button>
            )
          })}
        </div>
        <button className="btn friend" onClick={onLocal}>Play a friend on this screen</button>
      </section>

      <aside className="panel start">
        <Face traits={bot.face} id={`${bot.id}-big`} size={104} />
        <h2>{bot.name}</h2>
        <div className="muted">{bot.tier} · {bot.elo} Elo</div>
        <div className="tagline">{bot.tagline}</div>
        <p className="bio">{bot.bio}</p>
        <p className="style-line"><span>Style</span>{bot.style}</p>
        <p className="quote">“{bot.lines.greet}”</p>
        <div className="sides">
          {(['w', 'random', 'b'] as const).map((s) => (
            <button key={s} className={side === s ? 'on' : ''} onClick={() => setSide(s)}>
              {s === 'w' ? 'White' : s === 'b' ? 'Black' : 'Random'}
            </button>
          ))}
        </div>
        <div className="times">
          <button className={time === null ? 'on' : ''} onClick={() => setTime(null)}>No clock</button>
          {TIME_CONTROLS.map((t) => (
            <button key={t.label} className={time === t ? 'on' : ''} onClick={() => setTime(t)}>{t.label}</button>
          ))}
        </div>
        <button
          className="btn primary big"
          disabled={!open}
          onClick={() => onStart(bot, side === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : side, time)}
        >
          {open ? 'Play' : `Beat ${BOTS[botIndex - 1].name} to unlock`}
        </button>
      </aside>
    </div>
  )
}

function Library({ onOpen }: { onOpen: (game: GameRecord) => void }) {
  const [games] = useState(loadGames)
  const [pgn, setPgn] = useState('')
  const [error, setError] = useState('')

  const importPgn = () => {
    const chess = new Chess()
    try {
      chess.loadPgn(pgn.trim())
    } catch {
      setError('That PGN could not be read. Check that it is a complete game.')
      return
    }
    if (chess.history().length === 0) {
      setError('That PGN has no moves in it.')
      return
    }
    const h = chess.getHeaders()
    onOpen({
      id: `import-${Date.now()}`,
      date: new Date().toISOString(),
      pgn: pgn.trim(),
      white: h.White && h.White !== '?' ? h.White : 'White',
      black: h.Black && h.Black !== '?' ? h.Black : 'Black',
      result: h.Result && h.Result !== '*' ? h.Result : '',
    })
  }

  return (
    <div className="lobby">
      <section>
        <h1>Your games</h1>
        <p className="muted lead">Games against the bots are saved in this browser. Open any of them for a full review.</p>
        {games.length === 0 ? (
          <div className="empty-box">No games yet. Play a bot and it will show up here.</div>
        ) : (
          <div className="game-list">
            {games.map((g) => (
              <button key={g.id} className="game" onClick={() => onOpen(g)}>
                <span><strong>{g.white}</strong> vs <strong>{g.black}</strong></span>
                <span className="muted">{g.result} · {new Date(g.date).toLocaleDateString()}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <aside className="panel start left">
        <h2>Review any game</h2>
        <p className="muted">Paste a PGN from any site or app.</p>
        <textarea
          value={pgn}
          onChange={(e) => { setPgn(e.target.value); setError('') }}
          placeholder="1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 …"
          rows={9}
        />
        {error && <div className="error">{error}</div>}
        <button className="btn primary big" onClick={importPgn} disabled={!pgn.trim()}>Review game</button>
      </aside>
    </div>
  )
}
