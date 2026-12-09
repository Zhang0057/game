export interface InputActions {
  action: () => void;
  menu: () => void;
  gallery: () => void;
  mute: () => void;
}

export class InputController {
  private keys = new Set<string>();
  private pointers = new Map<number, string>();

  constructor(private root: HTMLElement, private actions: InputActions) {
    window.addEventListener('keydown', (event) => this.keyDown(event));
    window.addEventListener('keyup', (event) => this.keys.delete(event.key.toLowerCase()));
    window.addEventListener('blur', () => this.clear());
    document.addEventListener('visibilitychange', () => this.clear());
    this.root.querySelectorAll<HTMLElement>('[data-control]').forEach((button) => this.bindPointer(button));
  }

  get direction(): { x: number; y: number } {
    const left = this.keys.has('arrowleft') || this.keys.has('a') || this.keys.has('left');
    const right = this.keys.has('arrowright') || this.keys.has('d') || this.keys.has('right');
    const up = this.keys.has('arrowup') || this.keys.has('w') || this.keys.has('up');
    const down = this.keys.has('arrowdown') || this.keys.has('s') || this.keys.has('down');
    return { x: Number(right) - Number(left), y: Number(down) - Number(up) };
  }

  clear(): void {
    this.keys.clear();
    this.pointers.clear();
    this.root.querySelectorAll('.is-pressed').forEach((element) => element.classList.remove('is-pressed'));
  }

  private keyDown(event: KeyboardEvent): void {
    if ((event.target as HTMLElement)?.matches('input, textarea')) return;
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'enter'].includes(key)) event.preventDefault();
    if ([' ', 'enter', 'z'].includes(key) && !event.repeat) this.actions.action();
    else if (['escape', 'x'].includes(key) && !event.repeat) this.actions.menu();
    else if (key === 'p' && !event.repeat) this.actions.gallery();
    else if (key === 'm' && !event.repeat) this.actions.mute();
    else this.keys.add(key);
  }

  private bindPointer(button: HTMLElement): void {
    const control = button.dataset.control!;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      this.pointers.set(event.pointerId, control);
      button.classList.add('is-pressed');
      if (control === 'action') this.actions.action();
      else if (control === 'menu') this.actions.menu();
      else this.keys.add(control);
    });
    const release = (event: PointerEvent) => {
      const active = this.pointers.get(event.pointerId);
      if (!active) return;
      this.pointers.delete(event.pointerId);
      this.keys.delete(active);
      button.classList.remove('is-pressed');
    };
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
    button.addEventListener('contextmenu', (event) => event.preventDefault());
  }
}
