import { Injectable, signal } from '@angular/core';

export interface LayoutEntry {
  id: string;
  name?: string;
}

@Injectable({ providedIn: 'root' })
export class LayoutRegistryService {
  private readonly STORAGE_KEY = 'dashboard-layouts';

  layoutIds = signal<LayoutEntry[]>(this.loadEntries());

  private loadEntries(): LayoutEntry[] {
    try {
      const store = JSON.parse(localStorage.getItem(this.STORAGE_KEY) || '{}');
      return Object.keys(store)
        .sort((a, b) => {
          const aNum = Number(a);
          const bNum = Number(b);
          if (Number.isFinite(aNum) && Number.isFinite(bNum)) {
            return aNum - bNum;
          }
          if (Number.isFinite(aNum)) return -1;
          if (Number.isFinite(bNum)) return 1;
          return a.localeCompare(b);
        })
        .map(id => ({ id, name: store[id]?.name }));
    } catch {
      return [];
    }
  }

  refresh() {
    this.layoutIds.set(this.loadEntries());
  }
}
