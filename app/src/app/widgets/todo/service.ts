import { Injectable } from "@angular/core";
import { BehaviorSubject, firstValueFrom } from "rxjs";
import { WidgetStateService } from "../../services/widget-state.service";
import { Column, Task, TodoBoard, User, DEFAULT_TODO_USERS, createDefaultTodoBoard } from "./todo.models";

@Injectable()
export class TodoService {
  private readonly boardSubject = new BehaviorSubject<TodoBoard | null>(null);
  private persistenceContext: {
    boardId: string | null;
    widgetId: string | null;
    availableUsers: User[];
  } = {
    boardId: null,
    widgetId: null,
    availableUsers: [...DEFAULT_TODO_USERS],
  };

  board$ = this.boardSubject.asObservable();

  constructor(private widgetState: WidgetStateService) {}

  setPersistenceContext(
    boardId?: string | null,
    widgetId?: string | null,
    availableUsers?: User[] | null,
  ): void {
    this.persistenceContext = {
      boardId: boardId ?? null,
      widgetId: widgetId ?? null,
      availableUsers: this.mergeUsers(availableUsers ?? DEFAULT_TODO_USERS),
    };
  }

  async getAvailableUsers(providedUsers?: User[] | null): Promise<User[]> {
    const board = this.boardSubject.value;
    const taskAssignees = board?.columns.flatMap(column => column.tasks.flatMap(task => task.assignees ?? [])) ?? [];
    return this.mergeUsers(providedUsers ?? this.persistenceContext.availableUsers, taskAssignees);
  }

  async loadBoard(boardData?: TodoBoard | null): Promise<TodoBoard> {
    const persistedBoard = await this.loadPersistedBoard();
    const board = this.normalizeBoard(persistedBoard ?? boardData ?? createDefaultTodoBoard());
    this.boardSubject.next(board);
    this.writeLegacyBoardSnapshot(board);
    return board;
  }

  applyBoard(boardData?: TodoBoard | null): TodoBoard {
    const board = this.normalizeBoard(boardData ?? createDefaultTodoBoard());
    this.boardSubject.next(board);
    this.writeLegacyBoardSnapshot(board);
    return board;
  }

  async moveTask(taskId: string, fromColumnId: string, toColumnId: string, newIndex: number): Promise<void> {
    const board = this.boardSubject.value;
    if (!board) return;

    const fromColumn = board.columns.find(column => column.id === fromColumnId);
    const toColumn = board.columns.find(column => column.id === toColumnId);

    if (fromColumn && toColumn) {
      const taskIndex = fromColumn.tasks.findIndex(task => task.id === taskId);
      if (taskIndex >= 0) {
        const [task] = fromColumn.tasks.splice(taskIndex, 1);
        task.updatedAt = new Date().toISOString();
        toColumn.tasks.splice(newIndex, 0, task);

        this.updateTaskOrders(fromColumn);
        if (fromColumn !== toColumn) {
          this.updateTaskOrders(toColumn);
        }
      }
    }

    await this.saveBoard(board);
  }

  async addTaskToFirstColumn(title: string, description: string, assignees?: User[]): Promise<void> {
    const board = this.boardSubject.value;
    if (!board) return;

    const firstColumn = board.columns[0];
    if (!firstColumn) return;

    const now = new Date().toISOString();
    firstColumn.tasks.push({
      id: `task-${Date.now()}`,
      title,
      description,
      order: firstColumn.tasks.length,
      createdAt: now,
      updatedAt: now,
      assignees: assignees?.length ? assignees : undefined,
    });

    await this.saveBoard(board);
  }

  async editTask(taskId: string, newTitle: string, newDescription: string, assignees?: User[]): Promise<void> {
    const board = this.boardSubject.value;
    if (!board) return;

    for (const column of board.columns) {
      const task = column.tasks.find(entry => entry.id === taskId);
      if (!task) {
        continue;
      }

      task.title = newTitle;
      task.description = newDescription;
      task.updatedAt = new Date().toISOString();
      if (assignees !== undefined) {
        task.assignees = assignees;
      }
      break;
    }

    await this.saveBoard(board);
  }

  async deleteTask(taskId: string): Promise<void> {
    const board = this.boardSubject.value;
    if (!board) return;

    for (const column of board.columns) {
      const taskIndex = column.tasks.findIndex(task => task.id === taskId);
      if (taskIndex < 0) {
        continue;
      }

      column.tasks.splice(taskIndex, 1);
      this.updateTaskOrders(column);
      break;
    }

    await this.saveBoard(board);
  }

  private async saveBoard(board: TodoBoard): Promise<void> {
    const normalizedBoard = this.normalizeBoard(board);
    this.boardSubject.next(normalizedBoard);
    this.writeLegacyBoardSnapshot(normalizedBoard);
    await this.persistBoard(this.clone(board));
  }

  private updateTaskOrders(column: Column): void {
    column.tasks.forEach((task: Task, index: number) => { task.order = index; });
  }

  private async persistBoard(board: TodoBoard): Promise<void> {
    const { boardId, widgetId } = this.persistenceContext;
    if (!boardId || !widgetId) {
      return;
    }

    const payload: TodoBoard = {
      ...this.clone(board),
      columns: board.columns.map(column => ({
        ...column,
        tasks: column.tasks.map(task => ({
          ...task,
          assignees: task.assignees?.length ? this.mergeUsers(task.assignees) : undefined,
        })),
      })),
    };

    await firstValueFrom(this.widgetState.save('todo', boardId, widgetId, payload));
  }

  private extractBoardUsers(board: TodoBoard): User[] {
    return board.columns.flatMap(column => column.tasks.flatMap(task => task.assignees ?? []));
  }

  private async loadPersistedBoard(): Promise<TodoBoard | null> {
    const { boardId, widgetId } = this.persistenceContext;
    if (!boardId || !widgetId) {
      return null;
    }

    try {
      const saved = await firstValueFrom(this.widgetState.get<TodoBoard>('todo', boardId, widgetId));
      return this.hasColumns(saved) ? this.normalizeBoard(saved) : null;
    } catch {
      return null;
    }
  }

  private hasColumns(board: TodoBoard | null | undefined): board is TodoBoard {
    return !!board && Array.isArray(board.columns);
  }

  private normalizeBoard(board: TodoBoard): TodoBoard {
    const knownUsers = this.mergeUsers(this.persistenceContext.availableUsers, this.extractBoardUsers(board));
    return {
      ...this.clone(board),
      columns: (board.columns ?? []).map(column => ({
        ...column,
        tasks: (column.tasks ?? []).map(task => ({
          ...task,
          assignees: task.assignees?.length
            ? task.assignees.map(assignee =>
                knownUsers.find(user => user.id === assignee.id) ?? { ...assignee }
              )
            : undefined,
        })),
      })),
    };
  }

  private mergeUsers(...groups: Array<User[] | null | undefined>): User[] {
    const users = new Map<string, User>();

    for (const group of groups) {
      for (const user of group ?? []) {
        const key = `${user.id}:${user.name.trim().toLowerCase()}`;
        if (!users.has(key)) {
          users.set(key, { ...user });
        }
      }
    }

    return Array.from(users.values());
  }

  private clone<T>(value: T): T {
    return JSON.parse(JSON.stringify(value)) as T;
  }

  private writeLegacyBoardSnapshot(board: TodoBoard): void {
    try {
      localStorage.setItem('todo-board', JSON.stringify(board));
    } catch {
      // Ignore localStorage write failures.
    }
  }
}
