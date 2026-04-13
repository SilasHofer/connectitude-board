import { Injectable } from "@angular/core";
import { BehaviorSubject, firstValueFrom } from "rxjs";
import { ApiService, LayoutDto, LayoutWidgetDto } from "../../services/api.service";
import { Column, Task, TodoBoard, User, DEFAULT_TODO_USERS, createDefaultTodoBoard } from "./todo.models";

@Injectable()
export class TodoService {
  private readonly layoutStorageKey = 'dashboard-layouts';
  private readonly boardSubject = new BehaviorSubject<TodoBoard | null>(null);
  private persistenceContext: {
    layoutId: string | null;
    widgetInstanceId: string | null;
    availableUsers: User[];
  } = {
    layoutId: null,
    widgetInstanceId: null,
    availableUsers: [...DEFAULT_TODO_USERS],
  };

  board$ = this.boardSubject.asObservable();

  constructor(private api: ApiService) {}

  setPersistenceContext(
    layoutId?: string | null,
    widgetInstanceId?: string | null,
    availableUsers?: User[] | null,
  ): void {
    this.persistenceContext = {
      layoutId: layoutId ?? null,
      widgetInstanceId: widgetInstanceId ?? null,
      availableUsers: this.mergeUsers(availableUsers ?? DEFAULT_TODO_USERS),
    };
  }

  async getAvailableUsers(providedUsers?: User[] | null): Promise<User[]> {
    const board = this.boardSubject.value;
    const taskAssignees = board?.columns.flatMap(column => column.tasks.flatMap(task => task.assignees ?? [])) ?? [];
    return this.mergeUsers(providedUsers ?? this.persistenceContext.availableUsers, taskAssignees);
  }

  async loadBoard(boardData?: TodoBoard | null): Promise<TodoBoard> {
    const board = boardData ?? createDefaultTodoBoard();
    this.boardSubject.next(board);
    return board;
  }

  setBoard(board: TodoBoard): void {
    this.boardSubject.next(board);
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

  private updateTaskOrders(column: Column): void {
    column.tasks.forEach((task: Task, index: number) => { task.order = index; });
  }

  private async saveBoard(board: TodoBoard): Promise<void> {
    this.boardSubject.next(board);
    await this.persistBoard(this.clone(board));
  }

  private async persistBoard(board: TodoBoard): Promise<void> {
    const { layoutId, widgetInstanceId } = this.persistenceContext;
    if (!layoutId || !widgetInstanceId) {
      return;
    }

    const store = this.readStore();
    const layout = store[layoutId];
    const widget = layout?.widgets?.find((entry: any) => entry.id === widgetInstanceId);
    if (!layout || !widget) {
      return;
    }

    widget.inputs = {
      ...(widget.inputs ?? {}),
      boardData: this.clone(board),
      availableUsersInput: this.mergeUsers(this.persistenceContext.availableUsers, this.extractBoardUsers(board)),
      layoutId,
      widgetInstanceId,
    };

    this.writeStore(store);

    const payload = this.toLayoutDto(layoutId, layout);
    try {
      await firstValueFrom(this.api.updateLayout(payload.name, payload, true));
    } catch (error: any) {
      if (error?.status === 404) {
        await firstValueFrom(this.api.createLayout(payload, true));
        return;
      }

      throw error;
    }
  }

  private toLayoutDto(layoutId: string, layout: any): LayoutDto {
    const layoutName = layout?.name || `Layout ${layoutId}`;
    return {
      name: layoutName,
      displayName: layoutName,
      widgets: (layout?.widgets ?? []).map((widget: any) => this.toLayoutWidgetDto(widget)),
    };
  }

  private toLayoutWidgetDto(widget: any): LayoutWidgetDto {
    const sanitizedInputs = this.sanitizeInputs(widget?.inputs ?? {});
    const aiComment = sanitizedInputs['aiComment'];

    return {
      type: widget?.componentType ?? null,
      posX: widget?.x ?? 0,
      posY: widget?.y ?? 0,
      width: widget?.w ?? 1,
      height: widget?.h ?? 1,
      comment: typeof aiComment === 'string' ? aiComment : null,
      inputs: sanitizedInputs,
    };
  }

  private sanitizeInputs(inputs: Record<string, unknown>): Record<string, unknown> {
    return Object.entries(inputs).reduce<Record<string, unknown>>((acc, [key, value]) => {
      if (key === 'layoutId' || key === 'widgetInstanceId' || value === undefined) {
        return acc;
      }

      acc[key] = value;
      return acc;
    }, {});
  }

  private readStore(): Record<string, any> {
    try {
      return JSON.parse(localStorage.getItem(this.layoutStorageKey) || '{}');
    } catch {
      return {};
    }
  }

  private writeStore(store: Record<string, any>): void {
    localStorage.setItem(this.layoutStorageKey, JSON.stringify(store));
  }

  private extractBoardUsers(board: TodoBoard): User[] {
    return board.columns.flatMap(column => column.tasks.flatMap(task => task.assignees ?? []));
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
}
