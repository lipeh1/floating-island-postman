const tunes = {
  depart: [392, 523, 659, 784],
  star: [784, 988, 1175, 1568],
  breeze: [659, 988],
  miss: [392, 330],
  mail: [392, 494, 587],
  lamp: [523, 659, 784, 1047, 1319],
  shutter: [1175, 880],
  turn: [659, 784],
}

export function createSound(button: HTMLButtonElement) {
  let context: AudioContext | undefined
  let enabled = true
  try { enabled = localStorage.getItem('postman:sound') !== 'off' } catch { /* 使用默认音量。 */ }

  function unlock() {
    if (!enabled || !window.AudioContext) return
    try {
      context ??= new AudioContext()
      if (context.state === 'suspended') void context.resume().catch(() => {})
    } catch { /* 设备不支持播放时不打断操作。 */ }
  }

  function play(tune: keyof typeof tunes) {
    if (!enabled || !context || context.state !== 'running') return
    const ctx = context
    const quick = tune === 'shutter' || tune === 'turn'
    tunes[tune].forEach((hz, index) => {
      const at = ctx.currentTime + index * (quick ? .038 : tune === 'lamp' ? .164 : .092)
      const oscillator = ctx.createOscillator()
      const envelope = ctx.createGain()
      oscillator.frequency.value = hz
      oscillator.type = quick ? 'triangle' : 'sine'
      envelope.gain.setValueAtTime(.0001, at)
      envelope.gain.exponentialRampToValueAtTime(quick ? .042 : .073, at + .012)
      envelope.gain.exponentialRampToValueAtTime(.0001, at + (quick ? .175 : 1.02))
      oscillator.connect(envelope).connect(ctx.destination)
      oscillator.start(at)
      oscillator.stop(at + 1.03)
    })
  }

  function sync() {
    button.setAttribute('aria-pressed', String(enabled))
    button.title = enabled ? '关闭音效' : '开启音效'
  }
  sync()
  document.addEventListener('pointerdown', unlock)
  document.addEventListener('keydown', unlock)
  button.addEventListener('click', () => {
    enabled = !enabled
    sync()
    if (enabled) {
      unlock()
      play('turn')
    } else if (context) void context.suspend().catch(() => {})
    try { localStorage.setItem('postman:sound', enabled ? 'on' : 'off') } catch { /* 仅在本页生效。 */ }
  })
  return play
}
