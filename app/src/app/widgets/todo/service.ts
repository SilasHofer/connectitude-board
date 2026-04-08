import { Injectable } from "@angular/core";
import { BehaviorSubject, firstValueFrom } from "rxjs";
import { Column, TodoBoard, Task, User } from "./todo";
import { WidgetStateService } from "../../services/widget-state.service";

@Injectable()
export class TodoService {
  private readonly widgetType = 'todo';
  private boardId = '';
  private widgetId = '';

  private boardSubject = new BehaviorSubject<TodoBoard | null>(null);
  board$ = this.boardSubject.asObservable();

  private availableUsers: User[] = [
    { id: '1', name: 'Felix Cenusa' },
    { id: '2', name: 'Daniel Mohagheghifard' },
    { id: '3', name: 'Elias Bakhshi' },
    { id: '4', name: 'Adam Larsson' },
    { id: '5', name: 'Alexander Sundvisson' },
    { id: '6', name: 'Silas Hofer' },
    { id: '7', name: 'Marcus Ahlin' },
    { id: '8', name: 'William Stenqvist' },
    { id: '9', name: 'Nasrollah Moahammadi' },
    { id: '10', name: 'Daniel Svensson' },
  ];

  constructor(private widgetStateService: WidgetStateService) {}

  init(boardId: string, widgetId: string): void {
    this.boardId = boardId;
    this.widgetId = widgetId;
  }

  async getAvailableUsers(): Promise<User[]> {
    return this.availableUsers;
  }

  async loadBoard(): Promise<TodoBoard> {
    const saved = await firstValueFrom(
      this.widgetStateService.get<TodoBoard>(this.widgetType, this.boardId, this.widgetId)
    );

    const board: TodoBoard = saved?.columns
      ? saved
      : {
          id: '1',
          name: 'My Todo Board',
          columns: [
            { id: 'col-1', name: 'To Do',  order: 0, tasks: [] },
            { id: 'col-2', name: 'Doing',  order: 1, tasks: [] },
            { id: 'col-3', name: 'Done',   order: 2, tasks: [] },
          ]
        };

    this.boardSubject.next(board);
    return board;
  }

  setBoard(board: TodoBoard): void {
    this.boardSubject.next(board);
  }

  private async saveBoard(board: TodoBoard): Promise<void> {
    await firstValueFrom(
      this.widgetStateService.save<TodoBoard>(this.widgetType, this.boardId, this.widgetId, board)
    );
    this.boardSubject.next({ ...board });
  }

  async moveTask(taskId: string, fromColumnId: string, toColumnId: string, newIndex: number): Promise<void> {
    const board = this.boardSubject.value;
    if (!board) return;

    const fromColumn = board.columns.find(c => c.id === fromColumnId);
    const toColumn = board.columns.find(c => c.id === toColumnId);

    if (fromColumn && toColumn) {
      const taskIndex = fromColumn.tasks.findIndex(t => t.id === taskId);
      if (taskIndex >= 0) {
        const [task] = fromColumn.tasks.splice(taskIndex, 1);
        toColumn.tasks.splice(newIndex, 0, task);
        this.updateTaskOrders(fromColumn);
        if (fromColumn !== toColumn) this.updateTaskOrders(toColumn);
      }
    }

    await this.saveBoard(board);
  }

  private updateTaskOrders(column: Column): void {
    column.tasks.forEach((task: Task, index: number) => { task.order = index; });
  }

  async addTaskToFirstColumn(title: string, description: string, assignees?: User[]): Promise<void> {
    const board = this.boardSubject.value;
    if (!board) return;

    const firstColumn = board.columns[0];
    if (firstColumn) {
      const newTask: Task = {
        id: `task-${Date.now()}`,
        title,
        description,
        order: firstColumn.tasks.length,
        assignees: assignees && assignees.length > 0 ? assignees : undefined
      };
      firstColumn.tasks.push(newTask);
      await this.saveBoard(board);
    }
  }

  async editTask(taskId: string, newTitle: string, newDescription: string, assignees?: User[]): Promise<void> {
    const board = this.boardSubject.value;
    if (!board) return;

    for (const column of board.columns) {
      const task = column.tasks.find(t => t.id === taskId);
      if (task) {
        task.title = newTitle;
        task.description = newDescription;
        if (assignees !== undefined) task.assignees = assignees;
        break;
      }
    }

    await this.saveBoard(board);
  }

  async deleteTask(taskId: string): Promise<void> {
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
  }
}
