import { Injectable } from "@angular/core";
import { BehaviorSubject, Observable } from "rxjs";
import { AuditItem, FiveSBoard, TaskDefinition } from "./five-s";

@Injectable({ providedIn: 'root' })
export class FiveSService {
  private readonly STORAGE_KEY_PREFIX = '5s-custom-board-';
  private boardSubjects = new Map<string, BehaviorSubject<FiveSBoard | null>>();

  getBoard$(boardId: string): Observable<FiveSBoard | null> {
    if (!this.boardSubjects.has(boardId)) {
      this.boardSubjects.set(boardId, new BehaviorSubject<FiveSBoard | null>(null));
    }
    return this.boardSubjects.get(boardId)!.asObservable();
  }

  private getBoardSubject(boardId: string): BehaviorSubject<FiveSBoard | null> {
    if (!this.boardSubjects.has(boardId)) {
      this.boardSubjects.set(boardId, new BehaviorSubject<FiveSBoard | null>(null));
    }
    return this.boardSubjects.get(boardId)!;
  }

  async loadBoard(boardId: string): Promise<FiveSBoard> {
    try {
      // Simulate API call
      await this.delay(1000);

      const storageKey = this.STORAGE_KEY_PREFIX + boardId;
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const board = JSON.parse(saved);
        // Convert date strings back to Date obj
        board.auditItems.forEach((item: AuditItem) => {
          item.date = new Date(item.date);
        });
        this.getBoardSubject(boardId).next(board);
        return board;
      }

      // Default board
      const defaultBoard: FiveSBoard = {
        id: boardId,
        name: '5S Audit Board',
        auditItems: []
      };

      this.getBoardSubject(boardId).next(defaultBoard);
      return defaultBoard;
    } catch (error) {
      console.error('Failed to load board:', error);
      throw error;
    }
  }

  private async saveBoard(boardId: string, board: FiveSBoard): Promise<void> {
    // Simulate API call
    await this.delay(500);
    const storageKey = this.STORAGE_KEY_PREFIX + boardId;
    localStorage.setItem(storageKey, JSON.stringify(board));
    this.getBoardSubject(boardId).next({...board});
  }

  async addAuditItem(boardId: string, area: string, taskDefinitions: TaskDefinition[], scores: Record<string, number>, notes?: string): Promise<void> {
    try {
      const board = this.getBoardSubject(boardId).value;
      if (!board) return;

      const newItem: AuditItem = {
        id: `item-${ Date.now() }`,
        area,
        taskDefinitions: JSON.parse(JSON.stringify(taskDefinitions)), // Deep copy
        scores,
        notes,
        date: new Date()
      };

      board.auditItems.push(newItem);
      await this.saveBoard(boardId, board);
    } catch (error) {
      console.error('Failed to add audit item:', error);
      throw error;
    }
  }

  async editAuditItem(boardId: string, itemId: string, area: string, taskDefinitions: TaskDefinition[], scores: Record<string, number>, notes?: string): Promise<void> {
    try {
      const board = this.getBoardSubject(boardId).value;
      if (!board) return;

      const item = board.auditItems.find(i => i.id === itemId);
      if (item) {
        item.area = area;
        item.taskDefinitions = JSON.parse(JSON.stringify(taskDefinitions)); // Deep copy
        item.scores = scores;
        item.notes = notes;
        item.date = new Date();
      }

      await this.saveBoard(boardId, board);
    } catch (error) {
      console.error('Failed to edit audit item:', error);
      throw error;
    }
  }

  async deleteAuditItem(boardId: string, itemId: string): Promise<void> {
    try {
      const board = this.getBoardSubject(boardId).value;
      if (!board) return;

      const itemIndex = board.auditItems.findIndex(i => i.id === itemId);
      if (itemIndex >= 0) {
        board.auditItems.splice(itemIndex, 1);
      }

      await this.saveBoard(boardId, board);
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
