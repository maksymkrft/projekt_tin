export class UI {
  constructor(taskList) {
    this.taskList = taskList;
    this.dragSrcId = null;

    this.$form       = document.getElementById('task-form');
    this.$input      = document.getElementById('task-input');
    this.$charCount  = document.getElementById('char-count');
    this.$inputError = document.getElementById('input-error');
    this.$list       = document.getElementById('task-list');
    this.$empty      = document.getElementById('empty-state');
    this.$filters    = document.getElementById('filter-buttons');
    this.$search     = document.getElementById('search-input');
    this.$clearSearch = document.getElementById('clear-search');
    this.$exportBtn  = document.getElementById('export-btn');
    this.$importBtn  = document.getElementById('import-btn');
    this.$importFile = document.getElementById('import-file');
    this.$undoBtn    = document.getElementById('undo-btn');
    this.$redoBtn    = document.getElementById('redo-btn');
    this.$toast      = document.getElementById('toast');
    this.$totalCount = document.getElementById('total-count');
    this.$doneCount  = document.getElementById('done-count');

    this.#bindEvents();
    this.render();
  }

  // ---- event binding ----
  #bindEvents() {
    // form submit
    this.$form.addEventListener('submit', async (e) => {
      e.preventDefault();
      await this.#handleAdd();
    });

    // char counter
    this.$input.addEventListener('input', () => {
      const len = this.$input.value.length;
      this.$charCount.textContent = `${len}/200`;
      this.$charCount.classList.toggle('text-danger', len > 200);
      if (len <= 200) this.#clearError();
    });

    // filter buttons (delegation)
    this.$filters.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-filter]');
      if (!btn) return;
      this.taskList.setFilter(btn.dataset.filter);
      this.$filters.querySelectorAll('[data-filter]').forEach(b => {
        b.classList.toggle('active', b === btn);
      });
      this.render();
    });

    // search
    this.$search.addEventListener('input', () => {
      this.taskList.setSearch(this.$search.value);
      this.$clearSearch.classList.toggle('d-none', !this.$search.value);
      this.render();
    });

    this.$clearSearch.addEventListener('click', () => {
      this.$search.value = '';
      this.taskList.setSearch('');
      this.$clearSearch.classList.add('d-none');
      this.render();
    });

    // task list delegation
    this.$list.addEventListener('click', (e) => {
      const item = e.target.closest('.task-item');
      if (!item) return;
      const id = item.dataset.id;

      if (e.target.closest('.task-checkbox')) {
        this.taskList.toggle(id);
        this.render();
        return;
      }

      if (e.target.closest('.btn-delete')) {
        this.#confirmDelete(id, item);
        return;
      }

      if (e.target.closest('.btn-edit') || e.target.closest('.task-text')) {
        this.#startEdit(item, id);
        return;
      }
    });

    // drag-and-drop
    this.$list.addEventListener('dragstart', (e) => {
      const item = e.target.closest('.task-item');
      if (!item) return;
      this.dragSrcId = item.dataset.id;
      item.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
    });

    this.$list.addEventListener('dragend', (e) => {
      e.target.closest('.task-item')?.classList.remove('dragging');
      this.$list.querySelectorAll('.task-item').forEach(el => el.classList.remove('drag-over'));
    });

    this.$list.addEventListener('dragover', (e) => {
      e.preventDefault();
      const item = e.target.closest('.task-item');
      if (!item || item.dataset.id === this.dragSrcId) return;
      this.$list.querySelectorAll('.task-item').forEach(el => el.classList.remove('drag-over'));
      item.classList.add('drag-over');
    });

    this.$list.addEventListener('drop', (e) => {
      e.preventDefault();
      const item = e.target.closest('.task-item');
      if (!item || !this.dragSrcId) return;
      const toId = item.dataset.id;
      if (toId !== this.dragSrcId) {
        this.taskList.reorder(this.dragSrcId, toId);
        this.render();
      }
      this.dragSrcId = null;
    });

    // export
    this.$exportBtn.addEventListener('click', () => this.#handleExport());

    // import
    this.$importBtn.addEventListener('click', () => this.$importFile.click());
    this.$importFile.addEventListener('change', (e) => this.#handleImport(e));

    // undo/redo buttons
    this.$undoBtn.addEventListener('click', () => {
      if (this.taskList.undo()) { this.render(); this.#toast('Cofnięto.'); }
    });
    this.$redoBtn.addEventListener('click', () => {
      if (this.taskList.redo()) { this.render(); this.#toast('Przywrócono.'); }
    });

    // keyboard undo/redo
    document.addEventListener('keydown', (e) => {
      if (e.key === 'z' && (e.ctrlKey || e.metaKey) && !e.shiftKey) {
        e.preventDefault();
        if (this.taskList.undo()) { this.render(); this.#toast('Cofnięto (Ctrl+Z).'); }
      }
      if ((e.key === 'y' && (e.ctrlKey || e.metaKey)) ||
          (e.key === 'z' && (e.ctrlKey || e.metaKey) && e.shiftKey)) {
        e.preventDefault();
        if (this.taskList.redo()) { this.render(); this.#toast('Przywrócono.'); }
      }
    });
  }

  // ---- render ----
  render() {
    const tasks = this.taskList.getVisible();
    const all   = this.taskList.getAll();

    this.$list.innerHTML = '';

    if (tasks.length === 0) {
      this.$empty.classList.remove('d-none');
    } else {
      this.$empty.classList.add('d-none');
      tasks.forEach(task => this.$list.appendChild(this.#createItem(task)));
    }

    // stats
    const doneCount = all.filter(t => t.done).length;
    this.$totalCount.textContent = all.length;
    this.$doneCount.textContent  = doneCount;

    // undo/redo states
    this.$undoBtn.disabled = !this.taskList.canUndo();
    this.$redoBtn.disabled = !this.taskList.canRedo();
  }

  #createItem(task) {
    const li = document.createElement('li');
    li.className = `task-item list-group-item d-flex align-items-center gap-2 ${task.done ? 'done' : ''}`;
    li.dataset.id = task.id;
    li.draggable = true;

    li.innerHTML = `
      <span class="drag-handle text-muted" title="Przeciągnij, aby zmienić kolejność">☰</span>
      <input class="form-check-input task-checkbox flex-shrink-0" type="checkbox" 
             ${task.done ? 'checked' : ''} aria-label="Oznacz jako ukończone">
      <span class="task-text flex-grow-1">${this.#escapeHtml(task.text)}</span>
      <button class="btn btn-sm btn-outline-secondary btn-edit" title="Edytuj">✏️</button>
      <button class="btn btn-sm btn-outline-danger btn-delete" title="Usuń">🗑️</button>
    `;
    return li;
  }

  // ---- add ----
  async #handleAdd() {
    const text = this.$input.value;
    try {
      this.taskList.add(text);
      this.$input.value = '';
      this.$charCount.textContent = '0/200';
      this.#clearError();
      this.render();
      this.#toast('Zadanie dodane!');
    } catch (err) {
      this.#showError(err.message);
    }
  }

  // ---- delete with confirmation ----
  #confirmDelete(id, item) {
    const existing = item.querySelector('.delete-confirm');
    if (existing) {
      this.taskList.remove(id);
      this.render();
      this.#toast('Zadanie usunięte.');
      return;
    }
    const confirm = document.createElement('span');
    confirm.className = 'delete-confirm badge bg-danger ms-1';
    confirm.textContent = 'Kliknij ponownie, aby usunąć';
    item.appendChild(confirm);
    setTimeout(() => confirm.remove(), 3000);
  }

  // ---- inline edit ----
  #startEdit(item, id) {
    const textEl = item.querySelector('.task-text');
    const current = textEl.textContent;

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'form-control form-control-sm flex-grow-1';
    input.value = current;
    input.maxLength = 200;
    textEl.replaceWith(input);
    input.focus();

    const finish = () => {
      try {
        const updated = this.taskList.edit(id, input.value);
        if (updated) {
          this.render();
          this.#toast('Zadanie zaktualizowane.');
        }
      } catch (err) {
        this.#toast(err.message, 'danger');
        this.render();
      }
    };

    input.addEventListener('blur', finish);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
      if (e.key === 'Escape') { this.render(); }
    });
  }

  // ---- export ----
  #handleExport() {
    const json = this.taskList.exportJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url;
    a.download = `zadania-${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.#toast('Lista wyeksportowana.');
  }

  // ---- import ----
  async #handleImport(e) {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      this.taskList.importJSON(data);
      this.render();
      this.#toast(`Zaimportowano ${data.length} zadań.`);
    } catch (err) {
      this.#toast(`Błąd importu: ${err.message}`, 'danger');
    } finally {
      e.target.value = '';
    }
  }

  // ---- helpers ----
  #showError(msg) {
    this.$inputError.textContent = msg;
    this.$inputError.classList.remove('d-none');
    this.$input.classList.add('is-invalid');
  }

  #clearError() {
    this.$inputError.classList.add('d-none');
    this.$input.classList.remove('is-invalid');
  }

  #escapeHtml(text) {
    return text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  #toastTimer = null;
  #toast(msg, type = 'success') {
    this.$toast.textContent = msg;
    this.$toast.className = `toast-msg show bg-${type === 'danger' ? 'danger' : 'success'} text-white`;
    clearTimeout(this.#toastTimer);
    this.#toastTimer = setTimeout(() => {
      this.$toast.classList.remove('show');
    }, 2800);
  }
}
