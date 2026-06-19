import { TaskList } from './TaskList.js';
import { UI } from './UI.js';

document.addEventListener('DOMContentLoaded', () => {
  const taskList = new TaskList();
  new UI(taskList);
});
