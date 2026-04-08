import { Injectable } from "@angular/core";
import { BehaviorSubject } from "rxjs";
import { AuditItem, FiveSBoard } from "./five-s";

@Injectable({ providedIn: 'root' })
export class FiveSService {
  private readonly STORAGE_KEY = '5s-board';
  private boardSubject = new BehaviorSubject<FiveSBoard | null>(null);

  board$ = this.boardSubject.asObservable();

  async loadBoard(): Promise<FiveSBoard> {
    try {
      // Simulate API call
      await this.delay(1000);

      const saved = localStorage.getItem(this.STORAGE_KEY);
      if (saved) {
        const board = JSON.parse(saved);
        // Convert date strings back to Date obj
        board.auditItems.forEach((item: AuditItem) => {
          item.date = new Date(item.date);
        });
        this.boardSubject.next(board);
        return board;
      }

      // Default board
      const defaultBoard: FiveSBoard = {
        id: '1',
        name: '5S',
        auditItems: [
          // {
          //   id: 'item-1',
          //   area: 'Production Line 1',
          //   scores: {
          //     sort: 4,
          //     setInOrder: 3,
          //     shine: 5,
          //     standardize: 4,
          //     sustain: 3
          //   },
          //   notes: 'Good overall, needs work on sustain',
          //   date: new Date()
          // }
        ]
      };

      this.boardSubject.next(defaultBoard);
      return defaultBoard;
    } catch (error) {
      console.error('Failed to load board:', error);
      throw error;
    }
  }

  private async saveBoard(board: FiveSBoard): Promise<void> {
    // Simulate API call
    await this.delay(500);
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(board));
    this.boardSubject.next({ ...board });
  }

  async addAuditItem(area: string, scores: AuditItem['scores'], notes?: string): Promise<void> {
    try {
      const board = this.boardSubject.value;
      if (!board) return;

      const newItem: AuditItem = {
        id: `item-${Date.now()}`,
        area,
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
    try {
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
    } catch (error) {
      console.error('Failed to edit audit item:', error);
      throw error;
    }
  }

  async deleteAuditItem(itemId: string): Promise<void> {
    try {
      const board = this.boardSubject.value;
      if (!board) return;

      const itemIndex = board.auditItems.findIndex(i => i.id === itemId);
      if (itemIndex >= 0) {
        board.auditItems.splice(itemIndex, 1);
      }

      await this.saveBoard(board);
    } catch (error) {
      console.error('Failed to delete audit item:', error);
      throw error;
    }
  }

  // TODO: REMOVE WHEN API CALL IS IMPLEMENTED
  // Just to simulate API delay, can be removed when real API is implemented
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
