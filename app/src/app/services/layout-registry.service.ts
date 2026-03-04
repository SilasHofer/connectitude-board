import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class LayoutRegistryService {
  private readonly STORAGE_KEY = 'dashboard-layouts';

  layoutIds = signal<string[]>(this.loadIds());

  private loadIds(): string[] {
    try {
      const store = JSON.parse(localStorage.getItem(this.STORAGE_KEY) || '{}');
      return Object.keys(store).sort((a, b) => Number(a) - Number(b));
    } catch {
      return [];
    }
  }

  refresh() {
    this.layoutIds.set(this.loadIds());
  }
}
