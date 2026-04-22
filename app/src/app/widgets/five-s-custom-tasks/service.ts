import { Injectable } from "@angular/core";
import { BehaviorSubject, firstValueFrom, Observable } from "rxjs";
import { AuditItem, FiveSBoard, TaskDefinition } from "./five-s";
import { WidgetStateService } from "../../services/widget-state.service";

@Injectable()
export class FiveSService {
  private readonly widgetType = 'five-s-custom-tasks';
  private boardId = '';
  private widgetId = '';

  private boardSubject = new BehaviorSubject<FiveSBoard | null>(null);

  constructor(private widgetStateService: WidgetStateService) {}

  init(boardId: string, widgetId: string): void {
    this.boardId = boardId;
    this.widgetId = widgetId;
  }

  getBoard$(): Observable<FiveSBoard | null> {
    return this.boardSubject.asObservable();
  }

  setBoard(board: FiveSBoard): void {
    const withDates = {
      ...board,
      auditItems: board.auditItems.map(i => ({ ...i, date: new Date(i.date) }))
    };
    this.boardSubject.next(withDates);
  }

  async loadBoard(): Promise<FiveSBoard> {
    const saved = await firstValueFrom(
      this.widgetStateService.get<FiveSBoard>(this.widgetType, this.boardId, this.widgetId)
    );

    const board: FiveSBoard = saved?.auditItems
      ? saved
      : { id: this.widgetId, name: '5S Audit Board', auditItems: [] };

    board.auditItems.forEach(item => { item.date = new Date(item.date); });
    this.boardSubject.next(board);
    return board;
  }

  private async saveBoard(board: FiveSBoard): Promise<void> {
    await firstValueFrom(
      this.widgetStateService.save<FiveSBoard>(this.widgetType, this.boardId, this.widgetId, board)
    );
    this.boardSubject.next({ ...board });
  }

  async addAuditItem(area: string, taskDefinitions: TaskDefinition[], scores: Record<string, number>, notes?: string): Promise<void> {
    const board = this.boardSubject.value;
    if (!board) return;

    const newItem: AuditItem = {
      id: `item-${Date.now()}`,
      area,
      taskDefinitions: JSON.parse(JSON.stringify(taskDefinitions)),
      scores: { ...scores },
      notes,
      date: new Date()
    };

    board.auditItems.push(newItem);
    await this.saveBoard(board);
  }

  async editAuditItem(itemId: string, area: string, taskDefinitions: TaskDefinition[], scores: Record<string, number>, notes?: string): Promise<void> {
    const board = this.boardSubject.value;
    if (!board) return;

    const item = board.auditItems.find(i => i.id === itemId);
    if (item) {
      item.area = area;
      item.taskDefinitions = JSON.parse(JSON.stringify(taskDefinitions));
      item.scores = { ...scores };
      item.notes = notes;
      item.date = new Date();
    }

    await this.saveBoard(board);
  }

  async deleteAuditItem(itemId: string): Promise<void> {
    const board = this.boardSubject.value;
    if (!board) return;

    const itemIndex = board.auditItems.findIndex(i => i.id === itemId);
    if (itemIndex >= 0) board.auditItems.splice(itemIndex, 1);

    await this.saveBoard(board);
  }
}
