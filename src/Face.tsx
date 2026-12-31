// Illustrated bot portraits, drawn as SVG from a small set of traits so every
// bot gets a distinct face without shipping any image files.

export type FaceTraits = {
  bg: string
  skin: string
  shirt: string
  hair?: { style: HairStyle; color: string }
  eyes?: 'dot' | 'wide' | 'happy' | 'sleepy' | 'sharp'
  brows?: 'flat' | 'angry' | 'raised' | 'none'
  mouth?: 'smile' | 'grin' | 'flat' | 'smirk' | 'frown' | 'open'
  glasses?: boolean
  beard?: 'full' | 'stubble' | 'mustache'
  freckles?: boolean
  blush?: boolean
  earrings?: boolean
  headband?: string
  gapTooth?: boolean
  robot?: boolean
}

type HairStyle =
  | 'short'
  | 'sidepart'
  | 'spiky'
  | 'curly'
  | 'long'
  | 'bob'
  | 'bun'
  | 'buns'
  | 'bald'
  | 'beanie'
  | 'slick'

const INK = '#22252b'

function shade(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16)
  const ch = (shift: number) => Math.max(0, Math.min(255, ((n >> shift) & 255) + amount))
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`
}

function HairBack({ style, color }: { style: HairStyle; color: string }) {
  if (style === 'long') return <path d="M25 50 Q23 19 50 19 Q77 19 75 50 L78 88 L22 88 Z" fill={color} />
  if (style === 'bob') return <path d="M24 48 Q23 19 50 19 Q77 19 76 48 L76 66 Q71 71 66 66 L34 66 Q29 71 24 66 Z" fill={color} />
  return null
}

function HairFront({ style, color }: { style: HairStyle; color: string }) {
  switch (style) {
    case 'short':
      return <path d="M27 47 Q27 21 50 21 Q73 21 73 47 Q67 34 50 33 Q33 34 27 47 Z" fill={color} />
    case 'slick':
      return <path d="M27 45 Q28 20 50 20 Q72 20 73 45 Q68 29 50 28 Q32 29 27 45 Z" fill={color} />
    case 'sidepart':
      return <path d="M27 49 Q25 21 52 21 Q75 21 73 49 Q71 36 61 33 Q45 39 30 36 Z" fill={color} />
    case 'spiky':
      return (
        <path
          d="M26 47 L29 26 L36 31 L40 19 L47 28 L53 17 L58 28 L65 20 L67 31 L74 27 L74 47 Q67 35 50 34 Q33 35 26 47 Z"
          fill={color}
        />
      )
    case 'curly':
      return (
        <g fill={color}>
          {[[31, 35], [39, 27], [50, 23], [61, 27], [69, 35], [28, 45], [72, 45], [44, 31], [56, 31]].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="7.5" />
          ))}
        </g>
      )
    case 'long':
    case 'bob':
      return <path d="M27 46 Q29 23 50 23 Q71 23 73 46 Q62 31 50 34 Q38 31 27 46 Z" fill={color} />
    case 'bun':
      return (
        <g fill={color}>
          <circle cx="50" cy="17" r="8.5" />
          <path d="M27 47 Q27 21 50 21 Q73 21 73 47 Q67 34 50 33 Q33 34 27 47 Z" />
        </g>
      )
    case 'buns':
      return (
        <g fill={color}>
          <circle cx="29" cy="24" r="8.5" />
          <circle cx="71" cy="24" r="8.5" />
          <path d="M27 47 Q27 21 50 21 Q73 21 73 47 Q67 34 50 33 Q33 34 27 47 Z" />
        </g>
      )
    case 'bald':
      return (
        <g fill={color}>
          <circle cx="27" cy="45" r="5" />
          <circle cx="73" cy="45" r="5" />
        </g>
      )
    case 'beanie':
      return (
        <g>
          <path d="M26 42 Q26 16 50 16 Q74 16 74 42 Z" fill={color} />
          <rect x="24" y="36" width="52" height="8" rx="4" fill={shade(color, -30)} />
        </g>
      )
  }
}

function Eyes({ kind }: { kind: NonNullable<FaceTraits['eyes']> }) {
  return (
    <g>
      {[41, 59].map((x) => {
        if (kind === 'happy') return <path key={x} d={`M${x - 3.5} 52 Q${x} 47.5 ${x + 3.5} 52`} fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        if (kind === 'sleepy')
          return (
            <g key={x}>
              <path d={`M${x - 3.5} 51 L${x + 3.5} 51`} stroke={INK} strokeWidth="2" strokeLinecap="round" />
              <path d={`M${x - 2.5} 51 Q${x} 54.5 ${x + 2.5} 51 Z`} fill={INK} />
            </g>
          )
        if (kind === 'dot') return <circle key={x} cx={x} cy="51" r="2.5" fill={INK} />
        return (
          <g key={x}>
            <ellipse cx={x} cy="51" rx="4.4" ry={kind === 'sharp' ? 3 : 4.4} fill="#fff" />
            <circle cx={x} cy="51" r="2.2" fill={INK} />
            {kind === 'sharp' && <path d={`M${x - 5} 48.4 L${x + 5} 48.4`} stroke={INK} strokeWidth="1.6" strokeLinecap="round" />}
          </g>
        )
      })}
    </g>
  )
}

function Brows({ kind, color }: { kind: NonNullable<FaceTraits['brows']>; color: string }) {
  if (kind === 'none') return null
  const d =
    kind === 'angry'
      ? ['M36 42 L45 45.5', 'M64 42 L55 45.5']
      : kind === 'raised'
        ? ['M36.5 43.5 Q41 39.5 45.5 43', 'M54.5 43 Q59 39.5 63.5 43.5']
        : ['M36.5 43.5 L45.5 43.5', 'M54.5 43.5 L63.5 43.5']
  return (
    <g fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round">
      <path d={d[0]} />
      <path d={d[1]} />
    </g>
  )
}

function Mouth({ kind, gapTooth }: { kind: NonNullable<FaceTraits['mouth']>; gapTooth?: boolean }) {
  const line = { fill: 'none', stroke: INK, strokeWidth: 2, strokeLinecap: 'round' as const }
  switch (kind) {
    case 'grin':
      return (
        <g>
          <path d="M42 64 Q50 75 58 64 Z" fill="#fff" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          {gapTooth && <rect x="48.6" y="64.4" width="2.8" height="3.2" fill={INK} />}
        </g>
      )
    case 'flat':
      return <path d="M44 66.5 L56 66.5" {...line} />
    case 'smirk':
      return <path d="M44 66.5 Q52 69.5 58 63.5" {...line} />
    case 'frown':
      return <path d="M44 68 Q50 64 56 68" {...line} />
    case 'open':
      return <ellipse cx="50" cy="67" rx="4" ry="4.6" fill={INK} />
    default:
      return <path d="M43 65 Q50 71.5 57 65" {...line} />
  }
}

function Robot({ bg }: { bg: string }) {
  return (
    <>
      <circle cx="50" cy="50" r="50" fill={bg} />
      <rect x="20" y="82" width="60" height="30" rx="10" fill="#7d8792" />
      <rect x="43" y="70" width="14" height="14" fill="#96a0ab" />
      <path d="M50 26 L50 14" stroke="#b8c1cb" strokeWidth="3" />
      <circle cx="50" cy="12" r="4.5" fill="#f2c641" />
      <rect x="19" y="44" width="8" height="14" rx="3" fill="#96a0ab" />
      <rect x="73" y="44" width="8" height="14" rx="3" fill="#96a0ab" />
      <rect x="25" y="26" width="50" height="46" rx="10" fill="#d5dbe2" />
      <rect x="31" y="38" width="38" height="15" rx="7.5" fill={INK} />
      <circle cx="41" cy="45.5" r="3.6" fill="#f2c641" />
      <circle cx="59" cy="45.5" r="3.6" fill="#f2c641" />
      <g stroke="#7d8792" strokeWidth="2" strokeLinecap="round">
        <path d="M41 61 L41 66" />
        <path d="M47 61 L47 66" />
        <path d="M53 61 L53 66" />
        <path d="M59 61 L59 66" />
      </g>
    </>
  )
}

export function Face({ traits, size = 40, id }: { traits: FaceTraits; size?: number; id: string }) {
  const clip = `face-${id}-${size}`
  const { skin, hair } = traits
  const browColor = hair ? shade(hair.color, -25) : INK

  return (
    <svg className="face" width={size} height={size} viewBox="0 0 100 100" role="img" aria-hidden="true">
      <defs>
        <clipPath id={clip}>
          <circle cx="50" cy="50" r="50" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        {traits.robot ? (
          <Robot bg={traits.bg} />
        ) : (
          <>
            <circle cx="50" cy="50" r="50" fill={traits.bg} />
            {hair && <HairBack {...hair} />}
            <ellipse cx="50" cy="104" rx="36" ry="24" fill={traits.shirt} />
            <rect x="43" y="66" width="14" height="16" fill={shade(skin, -22)} />
            <circle cx="27.5" cy="53" r="5" fill={skin} />
            <circle cx="72.5" cy="53" r="5" fill={skin} />
            {traits.earrings && (
              <g fill="#f2c641">
                <circle cx="27" cy="59.5" r="2" />
                <circle cx="73" cy="59.5" r="2" />
              </g>
            )}
            <rect x="28" y="24" width="44" height="52" rx="21" fill={skin} />
            {traits.beard === 'full' && hair && (
              <path d="M28.5 54 Q29 80 50 81 Q71 80 71.5 54 Q68 61 60 60.5 L40 60.5 Q32 61 28.5 54 Z" fill={hair.color} />
            )}
            {traits.beard === 'stubble' && (
              <path d="M28.5 55 Q30 76 50 76.5 Q70 76 71.5 55 Q68 62 60 61.5 L40 61.5 Q32 62 28.5 55 Z" fill={INK} opacity="0.16" />
            )}
            {traits.blush && (
              <g fill="#e8647a" opacity="0.35">
                <circle cx="36" cy="60" r="4" />
                <circle cx="64" cy="60" r="4" />
              </g>
            )}
            {traits.freckles && (
              <g fill={shade(skin, -45)}>
                {[[35, 58], [38, 60.5], [41, 58], [59, 58], [62, 60.5], [65, 58]].map(([x, y]) => (
                  <circle key={`${x}-${y}`} cx={x} cy={y} r="0.9" />
                ))}
              </g>
            )}
            <Eyes kind={traits.eyes ?? 'dot'} />
            <Brows kind={traits.brows ?? 'flat'} color={browColor} />
            <path d="M50 54 Q47.5 59 51 60" fill="none" stroke={shade(skin, -45)} strokeWidth="1.6" strokeLinecap="round" />
            <Mouth kind={traits.mouth ?? 'smile'} gapTooth={traits.gapTooth} />
            {traits.beard === 'mustache' && hair && (
              <path d="M40 63.5 Q45 58.5 50 61.5 Q55 58.5 60 63.5 Q54 65.5 50 63.5 Q46 65.5 40 63.5 Z" fill={hair.color} />
            )}
            {hair && <HairFront {...hair} />}
            {traits.headband && <rect x="26" y="32" width="48" height="5.5" rx="2" fill={traits.headband} />}
            {traits.glasses && (
              <g fill="#ffffff22" stroke={INK} strokeWidth="1.8">
                <circle cx="41" cy="51" r="6.8" />
                <circle cx="59" cy="51" r="6.8" />
                <path d="M47.8 51 L52.2 51" fill="none" />
              </g>
            )}
          </>
        )}
      </g>
    </svg>
  )
}
