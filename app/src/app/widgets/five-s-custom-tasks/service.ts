import { Injectable } from "@angular/core";
import { BehaviorSubject, firstValueFrom, Observable } from "rxjs";
import { ApiService, LayoutDto, LayoutWidgetDto } from "../../services/api.service";
import { AuditItem, FiveSBoard, TaskDefinition, createDefaultFiveSCustomBoard } from "./five-s";

@Injectable()
export class FiveSService {
  private readonly layoutStorageKey = 'dashboard-layouts';
  private readonly boardSubjects = new Map<string, BehaviorSubject<FiveSBoard | null>>();
  private readonly persistenceContexts = new Map<string, { layoutId: string | null; widgetInstanceId: string | null }>();

  constructor(private api: ApiService) {}

  getBoard$(boardId: string): Observable<FiveSBoard | null> {
    return this.getBoardSubject(boardId).asObservable();
  }

  setPersistenceContext(boardId: string, layoutId?: string | null, widgetInstanceId?: string | null): void {
    this.persistenceContexts.set(boardId, {
      layoutId: layoutId ?? null,
      widgetInstanceId: widgetInstanceId ?? null,
    });
  }

  async loadBoard(boardId: string, boardData?: FiveSBoard | null): Promise<FiveSBoard> {
    const board = this.normalizeBoard(boardId, boardData ?? createDefaultFiveSCustomBoard(boardId));
    this.getBoardSubject(boardId).next(board);
    return board;
  }

  async addAuditItem(
    boardId: string,
    area: string,
    taskDefinitions: TaskDefinition[],
    scores: Record<string, number>,
    notes?: string
  ): Promise<void> {
    const board = this.getBoardSubject(boardId).value;
    if (!board) return;

    board.auditItems.push({
      id: `item-${Date.now()}`,
      area,
      taskDefinitions: this.clone(taskDefinitions),
      scores: this.clone(scores),
      notes,
      date: new Date()
    });

    await this.saveBoard(boardId, board);
  }

  async editAuditItem(
    boardId: string,
    itemId: string,
    area: string,
    taskDefinitions: TaskDefinition[],
    scores: Record<string, number>,
    notes?: string
  ): Promise<void> {
    const board = this.getBoardSubject(boardId).value;
    if (!board) return;

    const item = board.auditItems.find(entry => entry.id === itemId);
    if (item) {
      item.area = area;
      item.taskDefinitions = this.clone(taskDefinitions);
      item.scores = this.clone(scores);
      item.notes = notes;
      item.date = new Date();
    }

    await this.saveBoard(boardId, board);
  }

  async deleteAuditItem(boardId: string, itemId: string): Promise<void> {
    const board = this.getBoardSubject(boardId).value;
    if (!board) return;

    const itemIndex = board.auditItems.findIndex(entry => entry.id === itemId);
    if (itemIndex >= 0) {
      board.auditItems.splice(itemIndex, 1);
    }

    await this.saveBoard(boardId, board);
  }

  private async saveBoard(boardId: string, board: FiveSBoard): Promise<void> {
    this.getBoardSubject(boardId).next(board);
    await this.persistBoard(boardId, this.clone(board));
  }

  private async persistBoard(boardId: string, board: FiveSBoard): Promise<void> {
    const context = this.persistenceContexts.get(boardId);
    if (!context?.layoutId || !context.widgetInstanceId) {
      return;
    }

    const store = this.readStore();
    const layout = store[context.layoutId];
    const widget = layout?.widgets?.find((entry: any) => entry.id === context.widgetInstanceId);
    if (!layout || !widget) {
      return;
    }

    widget.inputs = {
      ...(widget.inputs ?? {}),
      boardData: this.clone(board),
      layoutId: context.layoutId,
      widgetInstanceId: context.widgetInstanceId,
    };

    this.writeStore(store);

    const payload = this.toLayoutDto(context.layoutId, layout);
    try {
      await firstValueFrom(this.api.updateLayout(payload.name, payload));
    } catch (error: any) {
      if (error?.status === 404) {
        await firstValueFrom(this.api.createLayout(payload));
        return;
      }

      throw error;
    }
  }

  private getBoardSubject(boardId: string): BehaviorSubject<FiveSBoard | null> {
    if (!this.boardSubjects.has(boardId)) {
      this.boardSubjects.set(boardId, new BehaviorSubject<FiveSBoard | null>(null));
    }

    return this.boardSubjects.get(boardId)!;
  }

  private normalizeBoard(boardId: string, board: FiveSBoard): FiveSBoard {
    const normalized = this.clone(board);
    normalized.id = normalized.id || boardId;
    normalized.name = normalized.name || '5S Audit Board';
    normalized.auditItems = (normalized.auditItems ?? []).map(item => ({
      ...item,
      taskDefinitions: (item.taskDefinitions ?? []).map(task => ({ ...task })),
      scores: { ...(item.scores ?? {}) },
      date: item.date ? new Date(item.date) : new Date(),
    }));

    return normalized;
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

    await this.saveBoard(board);
  }

  private writeStore(store: Record<string, any>): void {
    localStorage.setItem(this.layoutStorageKey, JSON.stringify(store));
  }

  private clone<T>(value: T): T {
    return JSON.parse(JSON.stringify(value)) as T;
  }
}
