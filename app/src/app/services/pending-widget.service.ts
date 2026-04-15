import { Injectable } from '@angular/core';

export interface PendingWidget {
  componentType: string;
  inputs?: Record<string, any>;
  layoutId?: string;
  defaultW?: number;
  defaultH?: number;
  posX?: number;
  posY?: number;
}

@Injectable({
  providedIn: 'root'
})
export class PendingWidgetService {
  private pendingKey = 'pending-widgets';
  private lastLayoutKey = 'last-layout-id';

  enqueue(widget: PendingWidget) {
    const queue = this.getQueue();
    queue.push(widget);
    localStorage.setItem(this.pendingKey, JSON.stringify(queue));
  }

  getQueue(): PendingWidget[] {
    const raw = localStorage.getItem(this.pendingKey);
    if (!raw) return [];
    try {
      return JSON.parse(raw) as PendingWidget[];
    } catch {
      return [];
    }
  }

  clearQueue() {
    localStorage.removeItem(this.pendingKey);
  }

  saveLastLayoutId(layoutId: string) {
    localStorage.setItem(this.lastLayoutKey, layoutId);
  }

  getLastLayoutId(): string | null {
    return localStorage.getItem(this.lastLayoutKey);
  }
}
