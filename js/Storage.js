export class Storage {
  static TASKS_KEY = 'todo_tasks';

  static save(tasks) {
    try {
      localStorage.setItem(this.TASKS_KEY, JSON.stringify(tasks));
    } catch (err) {
      console.error('Failed to save tasks:', err);
    }
  }

  static load() {
    try {
      const raw = localStorage.getItem(this.TASKS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(t => this.isValidTask(t));
    } catch (err) {
      console.error('Failed to load tasks:', err);
      return [];
    }
  }

  static isValidTask(task) {
    return (
      task &&
      typeof task.id === 'string' &&
      typeof task.text === 'string' &&
      typeof task.done === 'boolean' &&
      typeof task.order === 'number'
    );
  }

  static validateImport(data) {
    if (!Array.isArray(data)) throw new Error('Plik JSON musi zawierać tablicę zadań.');
    const invalid = data.filter(t => !this.isValidTask(t));
    if (invalid.length > 0) throw new Error(`${invalid.length} zadań ma nieprawidłową strukturę.`);
    return data;
  }
}
