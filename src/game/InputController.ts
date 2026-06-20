import * as THREE from "three";

export interface InputState {
  move: THREE.Vector2;     // normalized movement direction
  cameraDelta: THREE.Vector2; // mouse/touch camera rotation delta
  jump: boolean;
  run: boolean;
  blend: boolean;         // chameleon blend key (E or blend button)
}

export class InputController {
  private keys = new Set<string>();
  private _jump = false;
  private _blend = false;
  private _run = false;

  // Camera drag
  private isDragging = false;
  private lastPointer = new THREE.Vector2();
  cameraDelta = new THREE.Vector2();

  // Touch joystick (set externally from React HUD)
  joystickDir = new THREE.Vector2();

  constructor(private domElement: HTMLElement) {
    window.addEventListener("keydown",   this.onKeyDown);
    window.addEventListener("keyup",     this.onKeyUp);
    domElement.addEventListener("mousedown",  this.onMouseDown);
    window.addEventListener("mousemove",  this.onMouseMove);
    window.addEventListener("mouseup",    this.onMouseUp);
    domElement.addEventListener("touchstart", this.onTouchStart, { passive: true });
    window.addEventListener("touchmove",  this.onTouchMove,  { passive: true });
    window.addEventListener("touchend",   this.onTouchEnd,   { passive: true });
  }

  // ── Keyboard ─────────────────────────────────────────────────────────────────
  private onKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code);
    if (e.code === "Space")   { this._jump  = true; e.preventDefault(); }
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") this._run = true;
    if (e.code === "KeyE")    this._blend = true;
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") this._run = false;
  };

  // ── Mouse drag (PC camera) ───────────────────────────────────────────────────
  private onMouseDown = (e: MouseEvent) => {
    if (e.button !== 2 && e.button !== 0) return;
    this.isDragging = true;
    this.lastPointer.set(e.clientX, e.clientY);
    e.preventDefault();
  };

  private onMouseMove = (e: MouseEvent) => {
    if (!this.isDragging) return;
    this.cameraDelta.x += (e.clientX - this.lastPointer.x) * 0.003;
    this.cameraDelta.y += (e.clientY - this.lastPointer.y) * 0.003;
    this.lastPointer.set(e.clientX, e.clientY);
  };

  private onMouseUp = () => { this.isDragging = false; };

  // ── Touch drag (Mobile camera) ───────────────────────────────────────────────
  private rightTouchId: number | null = null;

  private onTouchStart = (e: TouchEvent) => {
    for (const touch of Array.from(e.changedTouches)) {
      // Right-half of screen = camera drag
      if (touch.clientX > window.innerWidth * 0.45 && this.rightTouchId === null) {
        this.rightTouchId = touch.identifier;
        this.lastPointer.set(touch.clientX, touch.clientY);
      }
    }
  };

  private onTouchMove = (e: TouchEvent) => {
    for (const touch of Array.from(e.changedTouches)) {
      if (touch.identifier === this.rightTouchId) {
        this.cameraDelta.x += (touch.clientX - this.lastPointer.x) * 0.004;
        this.cameraDelta.y += (touch.clientY - this.lastPointer.y) * 0.004;
        this.lastPointer.set(touch.clientX, touch.clientY);
      }
    }
  };

  private onTouchEnd = (e: TouchEvent) => {
    for (const touch of Array.from(e.changedTouches)) {
      if (touch.identifier === this.rightTouchId) this.rightTouchId = null;
    }
  };

  // ── External triggers (from React HUD buttons) ───────────────────────────────
  triggerJump()  { this._jump  = true; }
  triggerBlend() { this._blend = true; }

  // ── Read state ───────────────────────────────────────────────────────────────
  getState(): InputState {
    const move = new THREE.Vector2();

    // Keyboard
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp"))    move.y += 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown"))  move.y -= 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft"))  move.x -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) move.x += 1;

    // Joystick override (mobile)
    if (this.joystickDir.length() > 0.1) {
      move.copy(this.joystickDir);
    }

    if (move.length() > 1) move.normalize();

    const state: InputState = {
      move,
      cameraDelta: this.cameraDelta.clone(),
      jump:  this._jump,
      run:   this._run || move.length() > 0.9,
      blend: this._blend,
    };

    // Consume one-shot inputs
    this._jump  = false;
    this._blend = false;
    this.cameraDelta.set(0, 0);

    return state;
  }

  dispose() {
    window.removeEventListener("keydown",   this.onKeyDown);
    window.removeEventListener("keyup",     this.onKeyUp);
    this.domElement.removeEventListener("mousedown",  this.onMouseDown);
    window.removeEventListener("mousemove",  this.onMouseMove);
    window.removeEventListener("mouseup",    this.onMouseUp);
    this.domElement.removeEventListener("touchstart", this.onTouchStart);
    window.removeEventListener("touchmove",  this.onTouchMove);
    window.removeEventListener("touchend",   this.onTouchEnd);
  }
}
