export class Task {
  constructor({ id = null, text, done = false, order = 0 } = {}) {
    this.id = id || crypto.randomUUID();
    this.text = text;
    this.done = done;
    this.order = order;
  }

  toJSON() {
    return { id: this.id, text: this.text, done: this.done, order: this.order };
  }

  static fromJSON(obj) {
    return new Task(obj);
  }

  toggle() {
    this.done = !this.done;
  }
}
