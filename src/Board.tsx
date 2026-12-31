import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Chess, type Square } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import { THEMES, useProfile } from './store'

export type BoardArrow = { startSquare: string; endSquare: string; color: string }
export type Badge = { square: string; color: string; symbol: string }
export type Premove = { from: string; to: string }

type Props = {
  fen: string
  orientation: 'w' | 'b'
  /** Which side the user may move; omit for a read-only board. */
  movable?: 'w' | 'b'
  onMove?: (from: string, to: string, promotion?: string) => void
  /** Supplying this lets the user queue a move while the other side is thinking. */
  onPremove?: (premove: Premove | null) => void
  premove?: Premove | null
  lastMove?: { from: string; to: string }
  lastMoveColor?: string
  arrows?: BoardArrow[]
  badge?: Badge
}

const PROMOTIONS = [
  { piece: 'q', w: '♕', b: '♛', name: 'Queen' },
  { piece: 'r', w: '♖', b: '♜', name: 'Rook' },
  { piece: 'b', w: '♗', b: '♝', name: 'Bishop' },
  { piece: 'n', w: '♘', b: '♞', name: 'Knight' },
] as const

export function Board({
  fen, orientation, movable, onMove, onPremove, premove, lastMove, lastMoveColor, arrows, badge,
}: Props) {
  const theme = THEMES[useProfile().settings.theme]
  const [selected, setSelected] = useState<string | null>(null)
  const [promoting, setPromoting] = useState<{ from: string; to: string } | null>(null)
  const chess = useMemo(() => new Chess(fen), [fen])
  useEffect(() => {
    setSelected(null)
    setPromoting(null)
  }, [fen])

  // A finger hides the piece, so lift it and make it bigger while dragging. A touchscreen
  // laptop has both a mouse and fingers, so decide from each press, not from the device.
  const [touch, setTouch] = useState(
    () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches,
  )

  const live = movable !== undefined && !chess.isGameOver()
  const canMove = live && chess.turn() === movable
  const canPremove = live && !!onPremove && chess.turn() !== movable
  const targets = useMemo(
    () => (selected && canMove ? chess.moves({ square: selected as Square, verbose: true }) : []),
    [selected, canMove, chess],
  )
  const isMine = (square: string) => chess.get(square as Square)?.color === movable

  const tryMove = (from: string, to: string) => {
    if (canPremove) {
      if (from !== to && isMine(from)) onPremove?.({ from, to })
      return false
    }
    if (!canMove) return false
    const match = chess.moves({ square: from as Square, verbose: true }).find((m) => m.to === to)
    if (!match) return false
    if (match.promotion) {
      setPromoting({ from, to })
      return false
    }
    onMove?.(from, to)
    return true
  }

  const onSquare = (square: string) => {
    if (promoting) return setPromoting(null)
    if (canPremove) {
      if (selected && selected !== square) {
        onPremove?.({ from: selected, to: square })
        setSelected(null)
      } else {
        onPremove?.(null)
        setSelected(isMine(square) ? square : null)
      }
      return
    }
    if (!canMove) return
    if (selected && selected !== square && tryMove(selected, square)) {
      setSelected(null)
      return
    }
    setSelected(isMine(square) ? square : null)
  }

  const squareStyles: Record<string, CSSProperties> = {}
  if (lastMove) {
    const tint = lastMoveColor ?? '#f2c641'
    squareStyles[lastMove.from] = { boxShadow: `inset 0 0 0 100px ${tint}55` }
    squareStyles[lastMove.to] = { boxShadow: `inset 0 0 0 100px ${tint}88` }
  }
  if (chess.inCheck()) {
    const king = chess.findPiece({ type: 'k', color: chess.turn() })[0]
    if (king) squareStyles[king] = { background: 'radial-gradient(circle, #e5483fcc 20%, transparent 75%)' }
  }
  if (premove) {
    squareStyles[premove.from] = { boxShadow: 'inset 0 0 0 100px #d2555599' }
    squareStyles[premove.to] = { boxShadow: 'inset 0 0 0 100px #d25555cc' }
  }
  if (selected) squareStyles[selected] = { boxShadow: 'inset 0 0 0 100px #f2c64199' }
  for (const m of targets) {
    squareStyles[m.to] = {
      ...squareStyles[m.to],
      backgroundImage: m.captured
        ? 'radial-gradient(circle, transparent 58%, #14161a55 60%, #14161a55 72%, transparent 74%)'
        : 'radial-gradient(circle, #14161a55 18%, transparent 20%)',
    }
  }

  const interactive = canMove || canPremove

  return (
    <div
      className={`board${interactive ? ' playable' : ''}`}
      onPointerDownCapture={(e) => setTouch(e.pointerType !== 'mouse')}
      // A long press on a Windows touch screen opens the right-click menu; keep it off the board.
      onContextMenu={(e) => e.preventDefault()}
    >
      <Chessboard
        options={{
          id: 'board',
          position: fen,
          boardOrientation: orientation === 'w' ? 'white' : 'black',
          lightSquareStyle: { backgroundColor: theme.light },
          darkSquareStyle: { backgroundColor: theme.dark },
          lightSquareNotationStyle: { color: theme.dark },
          darkSquareNotationStyle: { color: theme.light },
          boardStyle: { borderRadius: 6, overflow: 'hidden' },
          animationDurationInMs: 160,
          dragActivationDistance: touch ? 6 : 2,
          allowDragOffBoard: false,
          draggingPieceStyle: touch ? { transform: 'scale(1.6) translateY(-30%)' } : { transform: 'scale(1.15)' },
          squareStyles,
          arrows: arrows ?? [],
          allowDrawingArrows: false,
          allowDragging: interactive,
          canDragPiece: ({ piece }) => interactive && piece.pieceType[0] === movable,
          onPieceDrag: ({ square }) => setSelected(square),
          onPieceDrop: ({ sourceSquare, targetSquare }) => {
            setSelected(null)
            return targetSquare ? tryMove(sourceSquare, targetSquare) : false
          },
          onSquareClick: ({ square }) => onSquare(square),
          squareRenderer: badge
            ? ({ square, children }) => (
                <div style={{ position: 'relative', width: '100%', height: '100%' }}>
                  {children}
                  {square === badge.square && (
                    <span className="badge" style={{ background: badge.color }}>
                      {badge.symbol}
                    </span>
                  )}
                </div>
              )
            : undefined,
        }}
      />
      {promoting && (
        <div className="promo" onClick={() => setPromoting(null)}>
          <div className="promo-box" onClick={(e) => e.stopPropagation()}>
            <span>Promote to</span>
            <div>
              {PROMOTIONS.map((p) => (
                <button
                  key={p.piece}
                  aria-label={p.name}
                  title={p.name}
                  onClick={() => {
                    const { from, to } = promoting
                    setPromoting(null)
                    onMove?.(from, to, p.piece)
                  }}
                >
                  {movable === 'b' ? p.b : p.w}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
