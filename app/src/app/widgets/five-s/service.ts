import { Injectable } from "@angular/core";
import { BehaviorSubject, firstValueFrom } from "rxjs";
import { AuditItem, FiveSBoard } from "./five-s";
import { WidgetStateService } from "../../services/widget-state.service";

@Injectable()
export class FiveSService {
  private readonly widgetType = 'five-s';
  private boardId = '';
  private widgetId = '';

  private boardSubject = new BehaviorSubject<FiveSBoard | null>(null);
  board$ = this.boardSubject.asObservable();

  constructor(private widgetStateService: WidgetStateService) {}

  init(boardId: string, widgetId: string): void {
    this.boardId = boardId;
    this.widgetId = widgetId;
  }

  async loadBoard(): Promise<FiveSBoard> {
    const saved = await firstValueFrom(
      this.widgetStateService.get<FiveSBoard>(this.widgetType, this.boardId, this.widgetId)
    );

    const board: FiveSBoard = saved?.auditItems ? saved : { id: '1', name: '5S', auditItems: [] };
    board.auditItems.forEach(item => { item.date = new Date(item.date); });
    this.boardSubject.next(board);
    return board;
  }

  setBoard(board: FiveSBoard): void {
    const withDates = { ...board, auditItems: board.auditItems.map(i => ({ ...i, date: new Date(i.date) })) };
    this.boardSubject.next(withDates);
  }

  private async saveBoard(board: FiveSBoard): Promise<void> {
    await firstValueFrom(
      this.widgetStateService.save<FiveSBoard>(this.widgetType, this.boardId, this.widgetId, board)
    );
    this.boardSubject.next({ ...board });
  }

  async addAuditItem(area: string, scores: AuditItem['scores'], notes?: string): Promise<void> {
    try {
      const board = this.boardSubject.value;
      if (!board) return;

      const newItem: AuditItem = {
        id: `item-${ Date.now() }`,
        area,
        taskDefinitions: [],
        scores,
        notes,
        date: new Date()
      };

      board.auditItems.push(newItem);
      await this.saveBoard(board);
    } catch (error) {
      console.error('Failed to add audit item:', error);
      throw error;
    }
  }

  async editAuditItem(itemId: string, area: string, scores: AuditItem['scores'], notes?: string): Promise<void> {
    const board = this.boardSubject.value;
    if (!board) return;

    const item = board.auditItems.find(i => i.id === itemId);
    if (item) {
      item.area = area;
      item.scores = scores;
      item.notes = notes;
      item.date = new Date();
    }

    await this.saveBoard(board);
  }

  async deleteAuditItem(itemId: string): Promise<void> {
    const board = this.boardSubject.value;
    if (!board) return;

    const itemIndex = board.auditItems.findIndex(i => i.id === itemId);
    if (itemIndex >= 0) {
      board.auditItems.splice(itemIndex, 1);
    }

    await this.saveBoard(board);
  }
}
