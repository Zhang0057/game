import type { SceneId } from '../scenes/definitions';
import type { Speaker } from '../story/storyData';

interface Track { notes: number[]; chords: number[][]; tempo: number; wave: OscillatorType; volume: number }
const BGM: Record<SceneId, Track> = {
  campus: { notes: [72, 76, 79, 76, 74, 77, 81, 77, 72, 76, 79, 83, 81, 79, 76, 74], chords: [[60, 64, 67], [65, 69, 72], [60, 64, 67], [67, 71, 74]], tempo: 92, wave: 'sine', volume: 0.047 },
  beijing: { notes: [69, 72, 76, 79, 77, 76, 74, 72, 69, 72, 76, 81, 79, 77, 76, 74], chords: [[57, 60, 64], [62, 65, 69], [57, 60, 64], [64, 67, 71]], tempo: 98, wave: 'triangle', volume: 0.035 },
  tianjin: { notes: [67, 71, 74, 78, 76, 74, 71, 69, 67, 71, 74, 79, 78, 76, 74, 71], chords: [[55, 59, 62], [60, 64, 67], [55, 59, 62], [62, 66, 69]], tempo: 84, wave: 'sine', volume: 0.045 },
  qingdao: { notes: [69, 73, 76, 81, 79, 76, 73, 71, 69, 73, 76, 79, 81, 79, 76, 73], chords: [[57, 61, 64], [62, 66, 69], [57, 61, 64], [64, 68, 71]], tempo: 102, wave: 'triangle', volume: 0.032 },
  xian: { notes: [72, 74, 76, 79, 81, 79, 76, 74, 69, 72, 74, 76, 79, 76, 74, 72], chords: [[60, 64, 67], [57, 60, 64], [62, 65, 69], [60, 64, 67]], tempo: 78, wave: 'sine', volume: 0.043 },
  station: { notes: [65, 69, 72, 69, 67, 71, 74, 71, 65, 69, 72, 76, 74, 72, 69, 67], chords: [[53, 57, 60], [55, 59, 62], [53, 57, 60], [60, 64, 67]], tempo: 76, wave: 'triangle', volume: 0.033 },
  starlight: { notes: [60, 67, 72, 76, 74, 72, 67, 64, 62, 69, 74, 77, 76, 74, 69, 67], chords: [[48, 55, 60], [53, 57, 60], [50, 57, 62], [55, 59, 62]], tempo: 68, wave: 'sine', volume: 0.043 },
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
      this.master.gain.value = 0.65;
      const warmthFilter = this.context.createBiquadFilter();
      warmthFilter.type = 'lowpass';
      warmthFilter.frequency.value = 3600;
      warmthFilter.Q.value = 0.25;
      this.master.connect(warmthFilter);
      warmthFilter.connect(this.context.destination);
    }
    await this.context.resume();
    const buffer = this.context.createBuffer(1, 1, this.context.sampleRate);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.master!);
    source.onended = () => source.disconnect();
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
    if (this.master && this.context) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.65, this.context.currentTime, 0.02);
    return this.muted;
  }

  contextState(): AudioContextState | 'uninitialized' { return this.context?.state ?? 'uninitialized'; }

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
      this.tone(note, this.nextNoteAt, beat * 1.65, track.volume, track.wave);
      if (this.noteIndex % 4 === 0) {
        const chord = track.chords[Math.floor(this.noteIndex / 4) % track.chords.length];
        this.tone(chord[0] - 12, this.nextNoteAt, beat * 3.8, 0.018, 'sine');
        chord.forEach((chordNote, index) => this.tone(chordNote, this.nextNoteAt + index * 0.035, beat * 3.3, 0.011, 'sine'));
      }
      this.noteIndex += 1;
      this.nextNoteAt += beat;
    }
  }

  private tone(note: number, at: number, duration: number, volume: number, wave: OscillatorType): void {
    if (!this.context || !this.master) return;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = wave;
    oscillator.frequency.value = 440 * 2 ** ((note - 69) / 12);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    oscillator.start(at);
    oscillator.stop(at + duration + 0.03);
  }

  sfx(kind: 'text' | 'heart' | 'success' | 'camera' | 'train' | 'cat' | 'star' | 'firework' | 'footstep' | 'page', speaker?: Speaker): void {
    if (!this.context || !this.master || this.muted) return;
    const now = this.context.currentTime;
    const presets = { text: [72, 0.025, 0.012], heart: [84, 0.16, 0.055], success: [88, 0.35, 0.065], camera: [48, 0.06, 0.06], train: [43, 0.65, 0.045], cat: [66, 0.18, 0.035], star: [91, 0.22, 0.05], firework: [55, 0.5, 0.04], footstep: [45, 0.035, 0.009], page: [67, 0.08, 0.018] } as const;
    const [defaultNote, duration, volume] = presets[kind];
    const note = kind === 'text' && speaker ? speaker === 'xiaotao' ? 66 : speaker === 'xiaoyang' ? 79 : 72 : defaultNote;
    this.tone(note, now, duration, volume, kind === 'train' || kind === 'footstep' ? 'triangle' : 'sine');
    if (kind === 'success' || kind === 'heart') this.tone(note + 4, now + 0.09, duration, volume * 0.7, 'sine');
  }
}
