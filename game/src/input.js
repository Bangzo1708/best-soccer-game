// Keyboard + mouse input for Tropika Kickoff.
// Movement keys are polled each frame; action keys and clicks queue one-shot
// events that the match loop drains, so a tap is never lost between frames.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouse = { x: 640, y: 444, down: false };
    this.pendingActions = [];
    this.onAnyGesture = null; // used to unlock WebAudio on first interaction
    this.attachListeners();
  }

  attachListeners() {
    window.addEventListener("keydown", (event) => {
      const key = event.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
        event.preventDefault();
      }
      if (!event.repeat) {
        if (key === " " || key === "k") this.pendingActions.push("shoot");
        if (key === "j" || key === "x") this.pendingActions.push("pass");
        if (key === "q" || key === "tab") {
          event.preventDefault();
          this.pendingActions.push("switch");
        }
        if (key === "p" || key === "escape") this.pendingActions.push("pause");
        if (key === "r") this.pendingActions.push("restart");
        if (key === "m") this.pendingActions.push("mute");
        if (key === "enter") this.pendingActions.push("confirm");
        if (key === "1" || key === "2" || key === "3") {
          this.pendingActions.push("length:" + key);
        }
      }
      this.keys.add(key);
      this.noteGesture();
    });
    window.addEventListener("keyup", (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    window.addEventListener("blur", () => this.keys.clear());

    this.canvas.addEventListener("mousemove", (event) => {
      const point = this.toGamePoint(event);
      this.mouse.x = point.x;
      this.mouse.y = point.y;
    });
    this.canvas.addEventListener("mousedown", (event) => {
      const point = this.toGamePoint(event);
      this.mouse.x = point.x;
      this.mouse.y = point.y;
      this.mouse.down = true;
      this.pendingActions.push(event.button === 2 ? "pass" : "click");
      this.noteGesture();
    });
    window.addEventListener("mouseup", () => {
      this.mouse.down = false;
    });
    this.canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  }

  // Convert a browser mouse event into the game's 1280x800 coordinate space.
  toGamePoint(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  noteGesture() {
    if (this.onAnyGesture) this.onAnyGesture();
  }

  // Current movement intent as a unit-ish vector from WASD / arrow keys.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has("a") || this.keys.has("arrowleft")) x -= 1;
    if (this.keys.has("d") || this.keys.has("arrowright")) x += 1;
    if (this.keys.has("w") || this.keys.has("arrowup")) y -= 1;
    if (this.keys.has("s") || this.keys.has("arrowdown")) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.SQRT2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  get sprinting() {
    return this.keys.has("shift");
  }

  // Hand the queued one-shot actions to the match loop and clear the queue.
  drainActions() {
    const actions = this.pendingActions;
    this.pendingActions = [];
    return actions;
  }
}
