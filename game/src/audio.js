// Synthesized match audio: referee whistle, boot thumps, goal roar.
// Everything is generated with WebAudio oscillators and filtered noise —
// no audio files, no network requests.

export class MatchAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
  }

  // Browsers only allow audio after a user gesture; call this from input.
  unlock() {
    if (this.context) {
      if (this.context.state === "suspended") this.context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.context = new AudioCtor();
    this.master = this.context.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.context.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  ready() {
    return Boolean(this.context && this.master && !this.muted);
  }

  // Short sine blip with a pitch glide; the building block for most sounds.
  blip({ from, to, seconds, type = "sine", volume = 0.25, delay = 0 }) {
    if (!this.ready()) return;
    const t0 = this.context.currentTime + delay;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  // Filtered white-noise burst: crowd noise, net swish, boot scuff.
  noiseBurst({ seconds, volume = 0.2, delay = 0, lowpass = 1200 }) {
    if (!this.ready()) return;
    const t0 = this.context.currentTime + delay;
    const frames = Math.max(1, Math.floor(this.context.sampleRate * seconds));
    const buffer = this.context.createBuffer(1, frames, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = Math.random() * 2 - 1;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = lowpass;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(t0);
  }

  whistle(blasts = 1) {
    for (let i = 0; i < blasts; i += 1) {
      this.blip({
        from: 2350,
        to: 2250,
        seconds: blasts > 1 && i === blasts - 1 ? 0.55 : 0.22,
        type: "square",
        volume: 0.06,
        delay: i * 0.3,
      });
    }
  }

  kick(power = 0.5) {
    this.blip({ from: 150, to: 55, seconds: 0.13, volume: 0.18 + power * 0.25 });
    this.noiseBurst({ seconds: 0.06, volume: 0.08, lowpass: 900 });
  }

  postClang() {
    this.blip({ from: 1180, to: 1120, seconds: 0.35, type: "triangle", volume: 0.16 });
    this.blip({ from: 1760, to: 1690, seconds: 0.22, type: "triangle", volume: 0.08 });
  }

  goalRoar() {
    this.noiseBurst({ seconds: 1.6, volume: 0.34, lowpass: 2400 });
    this.noiseBurst({ seconds: 1.1, volume: 0.2, delay: 0.15, lowpass: 1600 });
    [523, 659, 784, 1047].forEach((note, i) => {
      this.blip({ from: note, to: note, seconds: 0.34, type: "triangle", volume: 0.14, delay: i * 0.11 });
    });
  }

  tackleThud() {
    this.blip({ from: 110, to: 48, seconds: 0.16, volume: 0.3 });
    this.noiseBurst({ seconds: 0.09, volume: 0.12, lowpass: 700 });
  }

  uiClick() {
    this.blip({ from: 720, to: 540, seconds: 0.07, type: "triangle", volume: 0.12 });
  }
}
