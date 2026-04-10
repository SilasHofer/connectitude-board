import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface LayoutSelection {
  facilityId: string;
  roomId: string;
  boardId: string;
  layoutId: string;
}

export type LayoutStep = 'facility' | 'room' | 'board' | 'layout';

interface StoredSelection {
  facility: { facilityId: string, facilityName: string };
  room: { roomId: string, roomName: string };
  board: { boardId: string, boardName: string };
  layout: { layoutId: string, layoutName: string };
}

@Injectable({ providedIn: 'root' })
export class LayoutSelectionService {
  private readonly storageKey = 'layoutSelection';
  private readonly storageMap: Record<LayoutStep, string> = {
    facility: this.storageKey + 'Facility',
    room: this.storageKey + 'Room',
    board: this.storageKey + 'Board',
    layout: this.storageKey + 'Layout',
  };

  private selectionChanged$ = new BehaviorSubject<void>(undefined);
  readonly selection$ = this.selectionChanged$.asObservable();

  private notify(): void {
    this.selectionChanged$.next();
  }

  private setSelection<T extends LayoutStep>(step: T, value: StoredSelection[T] | null): void {
    const storageKey = this.storageMap[step];
    if (value) {
      localStorage.setItem(storageKey, JSON.stringify(value));
      return;
    }
    localStorage.removeItem(storageKey);
  }

  private getSelection<T extends LayoutStep>(step: T): StoredSelection[T] | null {
    const raw = localStorage.getItem(this.storageMap[step]);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as StoredSelection[T];
    } catch {
      return null;
    }
  }

  setSelectedFacility(facility: any): void {
    console.log('setSelectedFacility called with:', facility);
    console.log('facility?.id:', facility?.id);
    this.setSelection('facility', facility?.id ? {facilityId: facility.id, facilityName: facility.name} : null);
    this.notify();
  }

  getSelectedFacility(): { facilityId: string, facilityName: string } | null {
    return this.getSelection('facility');
  }

  setSelectedRoom(room: any): void {
    this.setSelection('room', room?.id ? {roomId: room.id, roomName: room.name} : null);
    this.notify();
  }

  getSelectedRoom(): { roomId: string, roomName: string } | null {
    return this.getSelection('room');
  }

  setSelectedBoard(board: any): void {
    this.setSelection('board', board?.id ? {boardId: board.id, boardName: board.name} : null);
    this.notify();
  }

  getSelectedBoard(): { boardId: string, boardName: string } | null {
    return this.getSelection('board');
  }

  setSelectedLayout(layout: any): void {
    this.setSelection('layout', layout?.id ? {layoutId: layout.id, layoutName: layout.name} : null);
    this.notify();
  }

  getSelectedLayout(): { layoutId: string, layoutName: string } | null {
    return this.getSelection('layout');
  }

  resetFromStep(step: LayoutStep): number {
    const order: LayoutStep[] = ['facility', 'room', 'board', 'layout'];
    const stepIndex = order.indexOf(step);
    for (let i = stepIndex; i < order.length; i++) {
      localStorage.removeItem(this.storageMap[order[i]]);
    }
    this.notify();
    return stepIndex + 1;
  }

  resetAfterStep(step: LayoutStep): void {
    const order: LayoutStep[] = ['facility', 'room', 'board', 'layout'];
    const stepIndex = order.indexOf(step);
    // Start at i+1 — keep the clicked step, clear everything after
    for (let i = stepIndex + 1; i < order.length; i++) {
      localStorage.removeItem(this.storageMap[order[i]]);
    }
    this.notify();
  }
}
