import type { Effect } from './effects'

// [frequency, onset, duration, gain, optional slide target] in Hz and seconds.
// Short, layered impacts for the board, softer pitched intervals for feedback.
type Note = [number, number, number, number, number?]
const tap: Note[] = [
  [690, 0, 0.12, 0.28, 305],
  [1620, 0, 0.055, 0.1, 1280],
]
const motifs: Record<Effect, Note[]> = {
  select: [
    [825, 0, 0.092, 0.21, 1080],
    [1660, 0, 0.049, 0.055],
  ],
  move: tap,
  capture: [
    [330, 0, 0.16, 0.34, 148],
    [1450, 0, 0.052, 0.15, 780],
    [520, 0.054, 0.13, 0.21, 240],
  ],
  check: [...tap, [880, 0.065, 0.2, 0.22], [1175, 0.145, 0.24, 0.18]],
  win: [
    [523, 0, 0.29, 0.24],
    [659, 0.1, 0.28, 0.22],
    [784, 0.2, 0.3, 0.21],
    [1047, 0.31, 0.52, 0.23],
    [1319, 0.31, 0.4, 0.085],
  ],
  loss: [
    [494, 0, 0.32, 0.23],
    [392, 0.14, 0.36, 0.23],
    [294, 0.3, 0.5, 0.27],
    [220, 0.3, 0.55, 0.12],
  ],
  draw: [
    [440, 0, 0.35, 0.21],
    [554, 0.12, 0.3, 0.17],
    [440, 0.24, 0.42, 0.2],
  ],
  undo: [
    [740, 0, 0.12, 0.23, 550],
    [494, 0.075, 0.16, 0.2, 370],
  ],
  wrong: [
    [240, 0, 0.16, 0.21, 200],
    [180, 0.09, 0.2, 0.19, 150],
  ],
  hint: [
    [660, 0, 0.18, 0.18],
    [988, 0.09, 0.25, 0.16],
  ],
  flip: [
    [410, 0, 0.12, 0.16, 580],
    [640, 0.06, 0.14, 0.14, 820],
  ],
  promote: [...tap, [784, 0.07, 0.22, 0.19], [988, 0.14, 0.21, 0.16]],
  castle: [...tap, [490, 0.095, 0.135, 0.25, 210]],
}

let level = 0
let context: AudioContext | undefined
let output: GainNode | undefined
export function setSoundLevel(volume: number) {
  level = Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 0
  if (output) output.gain.value = level
}

function activate() {
  if (!level || typeof window === 'undefined') return
  try {
    if (!context || context.state === 'closed') {
      const Engine =
        window.AudioContext ??
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Engine) return
      context = new Engine()
      output = context.createGain()
      output.gain.value = level
      output.connect(context.destination)
    }
    if (context.state !== 'running') void context.resume().catch(() => {})
  } catch {
    /* Some embedded browsers disable audio. Gameplay remains available. */
  }
}

// Wake audio in the gesture itself, including touch release on mobile. This
// also lets asynchronous computer moves and room replies play later.
export function listenForAudio() {
  const events = ['pointerdown', 'touchend', 'keydown', 'click']
  const wake = () => {
    if (context?.state !== 'running') activate()
  }
  for (const event of events) window.addEventListener(event, wake, { capture: true, passive: true })
  return () => {
    for (const event of events) window.removeEventListener(event, wake, true)
  }
}

export function sound(kind: Effect = 'move') {
  if (!level) return
  if (!context || context.state !== 'running') activate()
  const ctx = context,
    bus = output
  if (!ctx || !bus) return
  try {
    const now = ctx.currentTime
    for (const [hz, delay, duration, peak, end] of motifs[kind]) {
      const osc = ctx.createOscillator(),
        amp = ctx.createGain()
      const start = now + delay
      osc.type = end ? 'triangle' : 'sine'
      osc.frequency.setValueAtTime(hz, start)
      if (end) osc.frequency.exponentialRampToValueAtTime(end, start + duration * 0.74)
      amp.gain.setValueAtTime(0, start)
      amp.gain.linearRampToValueAtTime(peak, start + 0.004)
      amp.gain.exponentialRampToValueAtTime(0.0001, start + duration)
      osc.connect(amp).connect(bus)
      osc.start(start)
      osc.stop(start + duration + 0.005)
    }
  } catch {
    /* Interrupted devices can close an audio context mid-gesture. */
  }
}
