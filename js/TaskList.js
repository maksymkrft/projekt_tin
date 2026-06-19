import { Task } from './Task.js';
import { Storage } from './Storage.js';

export class TaskList {
  #tasks = [];
  #filter = 'all';
  #search = '';
  #undoStack = [];
  #redoStack = [];
  #maxHistory = 10;

  constructor() {
    const raw = Storage.load();
    this.#tasks = raw.map(t => Task.fromJSON(t));
  }

  get filter() { return this.#filter; }
  get search() { return this.#search; }

  // ---- snapshot helpers for undo/redo ----
  #snapshot() {
    return JSON.stringify(this.#tasks.map(t => t.toJSON()));
  }

  #pushUndo() {
    this.#undoStack.push(this.#snapshot());
    if (this.#undoStack.length > this.#maxHistory) this.#undoStack.shift();
    this.#redoStack = [];
  }

  undo() {
    if (!this.#undoStack.length) return false;
    this.#redoStack.push(this.#snapshot());
    const prev = this.#undoStack.pop();
    this.#tasks = JSON.parse(prev).map(t => Task.fromJSON(t));
    this.#save();
    return true;
  }

  redo() {
    if (!this.#redoStack.length) return false;
    this.#undoStack.push(this.#snapshot());
    const next = this.#redoStack.pop();
    this.#tasks = JSON.parse(next).map(t => Task.fromJSON(t));
    this.#save();
    return true;
  }

  canUndo() { return this.#undoStack.length > 0; }
  canRedo() { return this.#redoStack.length > 0; }

  // ---- CRUD ----
  add(text) {
    if (!text || text.trim().length === 0) throw new Error('Treść zadania nie może być pusta.');
    if (text.trim().length > 200) throw new Error('Treść zadania nie może przekraczać 200 znaków.');
    this.#pushUndo();
    const task = new Task({ text: text.trim(), order: this.#tasks.length });
    this.#tasks.push(task);
    this.#save();
    return task;
  }

  remove(id) {
    const idx = this.#tasks.findIndex(t => t.id === id);
    if (idx === -1) return false;
    this.#pushUndo();
    this.#tasks.splice(idx, 1);
    this.#reorder();
    this.#save();
    return true;
  }

  edit(id, text) {
    if (!text || text.trim().length === 0) throw new Error('Treść zadania nie może być pusta.');
    if (text.trim().length > 200) throw new Error('Treść nie może przekraczać 200 znaków.');
    const task = this.#tasks.find(t => t.id === id);
    if (!task) return false;
    this.#pushUndo();
    task.text = text.trim();
    this.#save();
    return task;
  }

  toggle(id) {
    const task = this.#tasks.find(t => t.id === id);
    if (!task) return false;
    this.#pushUndo();
    task.toggle();
    this.#save();
    return task;
  }

  reorder(fromId, toId) {
    const fromIdx = this.#tasks.findIndex(t => t.id === fromId);
    const toIdx   = this.#tasks.findIndex(t => t.id === toId);
    if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;
    this.#pushUndo();
    const [moved] = this.#tasks.splice(fromIdx, 1);
    this.#tasks.splice(toIdx, 0, moved);
    this.#reorder();
    this.#save();
  }

  #reorder() {
    this.#tasks.forEach((t, i) => { t.order = i; });
  }

  // ---- filter / search ----
  setFilter(f) { this.#filter = f; }
  setSearch(s) { this.#search = s; }

  getVisible() {
    const q = this.#search.trim().toLowerCase();
    return this.#tasks
      .filter(t => {
        if (this.#filter === 'active')    return !t.done;
        if (this.#filter === 'done')      return  t.done;
        return true;
      })
      .filter(t => !q || t.text.toLowerCase().includes(q));
  }

  getAll() { return [...this.#tasks]; }

  // ---- import / export ----
  exportJSON() {
    return JSON.stringify(this.#tasks.map(t => t.toJSON()), null, 2);
  }

  importJSON(data) {
    const validated = Storage.validateImport(data);
    this.#pushUndo();
    this.#tasks = validated.map(t => Task.fromJSON(t));
    this.#save();
  }

  #save() {
    Storage.save(this.#tasks.map(t => t.toJSON()));
  }
}
