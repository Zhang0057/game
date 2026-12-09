import type { SceneId } from '../scenes/definitions';

const BGM: Record<SceneId, { notes: number[]; tempo: number; wave: OscillatorType; volume: number }> = {
  campus: { notes: [72, 76, 79, 76, 74, 77, 81, 77, 72, 76, 79, 83, 81, 79, 76, 74], tempo: 92, wave: 'sine', volume: 0.055 },
  station: { notes: [65, 69, 72, 69, 67, 71, 74, 71, 65, 69, 72, 76, 74, 72, 69, 67], tempo: 76, wave: 'triangle', volume: 0.045 },
  coast: { notes: [69, 73, 76, 81, 79, 76, 73, 71, 69, 73, 76, 79, 81, 79, 76, 73], tempo: 108, wave: 'triangle', volume: 0.04 },
  starlight: { notes: [60, 67, 72, 76, 74, 72, 67, 64, 62, 69, 74, 77, 76, 74, 69, 67], tempo: 68, wave: 'sine', volume: 0.05 },
};

export class AudioEngine {
  private context?: AudioContext;
  private master?: GainNode;
  private timer?: number;
  private nextNoteAt = 0;
  private noteIndex = 0;
  private scene: SceneId = 'campus';
  private muted = false;
  private suspendedByVisibility = false;

  async unlock(): Promise<void> {
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0.8;
      const warmthFilter = this.context.createBiquadFilter();
      warmthFilter.type = 'lowpass';
      warmthFilter.frequency.value = 4800;
      warmthFilter.Q.value = 0.35;
      this.master.connect(warmthFilter);
      warmthFilter.connect(this.context.destination);
    }
    await this.context.resume();
    const buffer = this.context.createBuffer(1, 1, this.context.sampleRate);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.master!);
    source.start();
    this.startScheduler();
  }

  setScene(scene: SceneId): void {
    this.scene = scene;
    this.noteIndex = 0;
    if (this.context) this.nextNoteAt = this.context.currentTime + 0.05;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master && this.context) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.8, this.context.currentTime, 0.02);
    return this.muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  contextState(): AudioContextState | 'uninitialized' {
    return this.context?.state ?? 'uninitialized';
  }

  async visibilityChanged(hidden: boolean): Promise<void> {
    if (!this.context) return;
    if (hidden) {
      this.suspendedByVisibility = this.context.state === 'running';
      await this.context.suspend();
    } else if (this.suspendedByVisibility) {
      await this.context.resume();
      this.nextNoteAt = this.context.currentTime + 0.05;
      this.suspendedByVisibility = false;
    }
  }

  private startScheduler(): void {
    if (this.timer) return;
    this.nextNoteAt = this.context!.currentTime + 0.05;
    this.timer = window.setInterval(() => this.schedule(), 90);
  }

  private schedule(): void {
    if (!this.context || this.context.state !== 'running') return;
    const track = BGM[this.scene];
    const beat = 60 / track.tempo / 2;
    while (this.nextNoteAt < this.context.currentTime + 0.3) {
      const note = track.notes[this.noteIndex % track.notes.length];
      this.tone(note, this.nextNoteAt, beat * 1.65, track.volume, track.wave, this.master!);
      if (this.noteIndex % 4 === 0) this.tone(note - 24, this.nextNoteAt, beat * 3.5, track.volume * 0.65, 'sine', this.master!);
      this.noteIndex += 1;
      this.nextNoteAt += beat;
    }
  }

  private tone(note: number, at: number, duration: number, volume: number, wave: OscillatorType, output: AudioNode): void {
    if (!this.context) return;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = wave;
    oscillator.frequency.value = 440 * 2 ** ((note - 69) / 12);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    oscillator.connect(gain);
    gain.connect(output);
    oscillator.start(at);
    oscillator.stop(at + duration + 0.03);
  }

  sfx(kind: 'text' | 'heart' | 'success' | 'camera' | 'train' | 'cat' | 'star' | 'firework'): void {
    if (!this.context || !this.master || this.muted) return;
    const now = this.context.currentTime;
    const presets = {
      text: [76, 0.025, 0.018], heart: [84, 0.16, 0.07], success: [88, 0.35, 0.08],
      camera: [48, 0.06, 0.1], train: [43, 0.65, 0.055], cat: [66, 0.18, 0.04],
      star: [91, 0.22, 0.075], firework: [55, 0.5, 0.07],
    } as const;
    const [note, duration, volume] = presets[kind];
    this.tone(note, now, duration, volume, kind === 'camera' || kind === 'firework' ? 'square' : 'sine', this.master);
    if (kind === 'success' || kind === 'heart') this.tone(note + 4, now + 0.09, duration, volume * 0.8, 'sine', this.master);
  }
}
