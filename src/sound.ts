// Short synthesised sounds, so there are no audio files to download.
import { getProfile } from './store'

let ctx: AudioContext | null = null

function tone(freq: number, dur: number, type: OscillatorType, gain: number, delay = 0) {
  if (!ctx) return
  const t = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const amp = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  amp.gain.setValueAtTime(gain, t)
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(amp).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + dur)
}

export type Sound = 'move' | 'capture' | 'check' | 'end' | 'low' | 'right' | 'wrong'

export function playSound(kind: Sound) {
  if (!getProfile().settings.sound) return
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    return
  }
  if (kind === 'move') {
    tone(190, 0.07, 'triangle', 0.22)
    tone(95, 0.09, 'sine', 0.18)
  } else if (kind === 'capture') {
    tone(140, 0.1, 'square', 0.1)
    tone(70, 0.14, 'triangle', 0.24)
  } else if (kind === 'check') {
    tone(620, 0.09, 'triangle', 0.14)
    tone(830, 0.12, 'triangle', 0.14, 0.08)
  } else if (kind === 'end') {
    tone(392, 0.16, 'triangle', 0.14)
    tone(494, 0.16, 'triangle', 0.14, 0.13)
    tone(587, 0.3, 'triangle', 0.14, 0.26)
  } else if (kind === 'low') {
    tone(880, 0.07, 'square', 0.06)
    tone(880, 0.07, 'square', 0.06, 0.14)
  } else if (kind === 'right') {
    tone(523, 0.1, 'triangle', 0.14)
    tone(784, 0.18, 'triangle', 0.14, 0.09)
  } else {
    tone(196, 0.18, 'sawtooth', 0.07)
  }
}

export function soundForMove(san: string, captured: boolean): Sound {
  if (san.includes('#')) return 'end'
  if (san.includes('+')) return 'check'
  return captured ? 'capture' : 'move'
}
