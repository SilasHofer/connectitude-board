import { Injectable } from "@angular/core";
import { BehaviorSubject, firstValueFrom, Observable } from "rxjs";
import { WidgetStateService } from "../../services/widget-state.service";
import { AuditItem, FiveSBoard, TaskDefinition, createDefaultFiveSCustomBoard } from "./five-s";

@Injectable()
export class FiveSService {
  private readonly boardSubjects = new Map<string, BehaviorSubject<FiveSBoard | null>>();
  private readonly persistenceContexts = new Map<string, {
    boardId: string | null;
    widgetId: string | null;
    widgetType: 'five-s' | 'five-s-custom-tasks';
  }>();

  constructor(private widgetState: WidgetStateService) {}

  getBoard$(boardId: string): Observable<FiveSBoard | null> {
    return this.getBoardSubject(boardId).asObservable();
  }

  setPersistenceContext(
    boardId: string,
    widgetType: 'five-s' | 'five-s-custom-tasks',
    widgetId?: string | null,
    persistedBoardId?: string | null,
  ): void {
    this.persistenceContexts.set(boardId, {
      boardId: persistedBoardId ?? null,
      widgetId: widgetId ?? null,
      widgetType,
    });
  }

  async loadBoard(boardId: string, boardData?: FiveSBoard | null): Promise<FiveSBoard> {
    const persistedBoard = await this.loadPersistedBoard(boardId);
    const board = this.normalizeBoard(boardId, persistedBoard ?? boardData ?? createDefaultFiveSCustomBoard(boardId));
    this.getBoardSubject(boardId).next(board);
    return board;
  }

  applyBoard(boardId: string, boardData?: FiveSBoard | null): FiveSBoard {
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
    this.getBoardSubject(boardId).next(this.normalizeBoard(boardId, board));
    await this.persistBoard(boardId, this.clone(board));
  }

  private async persistBoard(boardId: string, board: FiveSBoard): Promise<void> {
    const context = this.persistenceContexts.get(boardId);
    if (!context?.boardId || !context.widgetId) {
      return;
    }

    await firstValueFrom(
      this.widgetState.save(context.widgetType, context.boardId, context.widgetId, this.normalizeBoard(boardId, board))
    );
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

  private async loadPersistedBoard(boardId: string): Promise<FiveSBoard | null> {
    const context = this.persistenceContexts.get(boardId);
    if (!context?.boardId || !context.widgetId) {
      return null;
    }

    try {
      const saved = await firstValueFrom(
        this.widgetState.get<FiveSBoard>(context.widgetType, context.boardId, context.widgetId)
      );
      return saved && Array.isArray(saved.auditItems) ? this.normalizeBoard(boardId, saved) : null;
    } catch {
      return null;
    }
  }

  private clone<T>(value: T): T {
    return JSON.parse(JSON.stringify(value)) as T;
  }
}
