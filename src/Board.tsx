import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Chess, type Square } from 'chess.js'
import { Chessboard } from 'react-chessboard'

export type BoardArrow = { startSquare: string; endSquare: string; color: string }
export type Badge = { square: string; color: string; symbol: string }

type Props = {
  fen: string
  orientation: 'w' | 'b'
  /** Which side the user may move; omit for a read-only board. */
  movable?: 'w' | 'b'
  onMove?: (from: string, to: string, promotion?: string) => void
  lastMove?: { from: string; to: string }
  lastMoveColor?: string
  arrows?: BoardArrow[]
  badge?: Badge
}

export function Board({ fen, orientation, movable, onMove, lastMove, lastMoveColor, arrows, badge }: Props) {
  const [selected, setSelected] = useState<string | null>(null)
  const chess = useMemo(() => new Chess(fen), [fen])
  useEffect(() => {
    setSelected(null)
  }, [fen])

  // A finger hides the piece, so lift it and make it bigger while dragging. A touchscreen
  // laptop has both a mouse and fingers, so decide from each press, not from the device.
  const [touch, setTouch] = useState(
    () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches,
  )

  const canMove = movable !== undefined && chess.turn() === movable && !chess.isGameOver()
  const targets = useMemo(
    () => (selected && canMove ? chess.moves({ square: selected as Square, verbose: true }) : []),
    [selected, canMove, chess],
  )

  const tryMove = (from: string, to: string) => {
    if (!canMove) return false
    const match = chess.moves({ square: from as Square, verbose: true }).find((m) => m.to === to)
    if (!match) return false
    onMove?.(from, to, match.promotion ? 'q' : undefined)
    return true
  }

  const onSquare = (square: string) => {
    if (!canMove) return
    if (selected && selected !== square && tryMove(selected, square)) {
      setSelected(null)
      return
    }
    const piece = chess.get(square as Square)
    setSelected(piece && piece.color === movable ? square : null)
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
  if (selected) squareStyles[selected] = { boxShadow: 'inset 0 0 0 100px #f2c64199' }
  for (const m of targets) {
    squareStyles[m.to] = {
      ...squareStyles[m.to],
      backgroundImage: m.captured
        ? 'radial-gradient(circle, transparent 58%, #14161a55 60%, #14161a55 72%, transparent 74%)'
        : 'radial-gradient(circle, #14161a55 18%, transparent 20%)',
    }
  }

  return (
    <div
      className={`board${canMove ? ' playable' : ''}`}
      onPointerDownCapture={(e) => setTouch(e.pointerType !== 'mouse')}
      // A long press on a Windows touch screen opens the right-click menu; keep it off the board.
      onContextMenu={(e) => e.preventDefault()}
    >
      <Chessboard
        options={{
          id: 'board',
          position: fen,
          boardOrientation: orientation === 'w' ? 'white' : 'black',
          lightSquareStyle: { backgroundColor: '#ebe4d2' },
          darkSquareStyle: { backgroundColor: '#5d7d8f' },
          lightSquareNotationStyle: { color: '#5d7d8f' },
          darkSquareNotationStyle: { color: '#ebe4d2' },
          boardStyle: { borderRadius: 6, overflow: 'hidden' },
          animationDurationInMs: 160,
          dragActivationDistance: touch ? 6 : 2,
          allowDragOffBoard: false,
          draggingPieceStyle: touch ? { transform: 'scale(1.6) translateY(-30%)' } : { transform: 'scale(1.15)' },
          squareStyles,
          arrows: arrows ?? [],
          allowDrawingArrows: false,
          allowDragging: canMove,
          canDragPiece: ({ piece }) => canMove && piece.pieceType[0] === movable,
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
    </div>
  )
}
