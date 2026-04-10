import { Injectable } from "@angular/core";
import { BehaviorSubject } from "rxjs";
import { Column, Task, TodoBoard, User } from "./todo";

@Injectable({ providedIn: 'root' })
export class TodoService {
  private readonly STORAGE_KEY = 'todo-board';
  private boardSubject = new BehaviorSubject<TodoBoard | null>(null);

  board$ = this.boardSubject.asObservable();

  private availableUsers: User[] = [
    {id: '1', name: 'Felix Cenusa'},
    {id: '2', name: 'Daniel Mohagheghifard'},
    {id: '3', name: 'Elias Bakhshi'},
    {id: '4', name: 'Adam Larsson'},
    {id: '5', name: 'Alexander Sundvisson'},
    {id: '6', name: 'Silas Hofer'},
    {id: '7', name: 'Marcus Ahlin'},
    {id: '8', name: 'William Stenqvist'},
    {id: '9', name: 'Nasrollah Moahammadi'},
    {id: '10', name: 'Daniel Svensson'},
  ];

  async getAvailableUsers(): Promise<User[]> {
    // simulate API call
    await this.delay(500);
    return this.availableUsers;
  }

  async loadBoard(): Promise<TodoBoard> {
    try {
      // Simulate API call
      await this.delay(1000);

      const saved = localStorage.getItem(this.STORAGE_KEY);
      if (saved) {
        const board = JSON.parse(saved);
        this.boardSubject.next(board);
        return board;
      }

      // Default board
      const defaultBoard = {
        id: '1',
        name: 'My Todo Board',
        columns: [
          {
            id: 'col-1',
            name: 'To Do',
            order: 0,
            tasks: []
          },
          {
            id: 'col-2',
            name: 'Doing',
            order: 1,
            tasks: []
          },
          {
            id: 'col-3',
            name: 'Done',
            order: 2,
            tasks: []
          },
        ]
      };

      this.boardSubject.next(defaultBoard);
      return defaultBoard;
    } catch (error) {
      console.error('Failed to load board:', error);
      throw error;
    }
  }

  async moveTask(taskId: string, fromColumnId: string, toColumnId: string, newIndex: number): Promise<void> {
    try {
      const board = this.boardSubject.value;
      if (!board) return;

      // Update the data structure
      const fromColumn = board.columns.find(c => c.id === fromColumnId);
      const toColumn = board.columns.find(c => c.id === toColumnId);

      if (fromColumn && toColumn) {
        const taskIndex = fromColumn.tasks.findIndex(t => t.id === taskId);
        if (taskIndex >= 0) {
          const [task] = fromColumn.tasks.splice(taskIndex, 1);
          toColumn.tasks.splice(newIndex, 0, task);

          // Update order values
          this.updateTaskOrders(fromColumn);
          if (fromColumn !== toColumn) {
            this.updateTaskOrders(toColumn);
          }
        }
      }

      // Persist changes
      await this.saveBoard(board);
    } catch (error) {
      console.error('Failed to move task:', error);
      throw error;
    }
  }

  private async saveBoard(board: TodoBoard): Promise<void> {
    // Simulate API call
    await this.delay(500);
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(board));
    this.boardSubject.next({...board});
  }

  private updateTaskOrders(column: Column): void {
    column.tasks.forEach((task: Task, index: number) => {
      task.order = index;
    });
  }

  async addTaskToFirstColumn(title: string, description: string, assignees?: User[]): Promise<void> {
    try {
      const board = this.boardSubject.value;
      if (!board) return;

      const firstColumn = board.columns[0];
      if (firstColumn) {
        const newTask: Task = {
          id: `task-${ Date.now() }`,
          title,
          description,
          order: firstColumn.tasks.length,
          assignees: assignees && assignees.length > 0 ? assignees : undefined
        };
        firstColumn.tasks.push(newTask);
        await this.saveBoard(board);
      }
    } catch (error) {
      console.error('Failed to add task:', error);
      throw error;
    }
  }

  async editTask(taskId: string, newTitle: string, newDescription: string, assignees?: User[]): Promise<void> {
    try {
      const board = this.boardSubject.value;
      if (!board) return;

      for (const column of board.columns) {
        const task = column.tasks.find(t => t.id === taskId);
        if (task) {
          task.title = newTitle;
          task.description = newDescription;
          if (assignees !== undefined) {
            task.assignees = assignees;
          }
          break;
        }
      }

      await this.saveBoard(board);
    } catch (error) {
      console.error('Failed to edit task:', error);
      throw error;
    }
  }

  async deleteTask(taskId: string): Promise<void> {
    try {
      const board = this.boardSubject.value;
      if (!board) return;

      for (const column of board.columns) {
        const taskIndex = column.tasks.findIndex(t => t.id === taskId);
        if (taskIndex >= 0) {
          column.tasks.splice(taskIndex, 1);
          break;
        }
      }

      await this.saveBoard(board);
    } catch (error) {
      console.error('Failed to delete task:', error);
      throw error;
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
