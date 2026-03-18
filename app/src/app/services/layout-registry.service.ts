import { Injectable, signal } from '@angular/core';
import { ApiService } from './api.service';

export interface LayoutEntry {
  id: string;
  name?: string;
}

@Injectable({ providedIn: 'root' })
export class LayoutRegistryService {
  private readonly STORAGE_KEY = 'dashboard-layouts';

  layoutIds = signal<LayoutEntry[]>(this.loadEntriesFromLocal());

  constructor(private api: ApiService) {
    // Attempt to hydrate layout names from the database on startup.
    this.refresh();
  }

  private loadEntriesFromLocal(): LayoutEntry[] {
    try {
      const store = JSON.parse(localStorage.getItem(this.STORAGE_KEY) || '{}');
      return this.sortEntries(
        Object.keys(store).map(id => ({ id, name: store[id]?.name }))
      );
    } catch {
      return [];
    }
  }

  private sortEntries(entries: LayoutEntry[]): LayoutEntry[] {
    return entries.sort((a, b) => {
      const aNum = Number(a.id);
      const bNum = Number(b.id);
      if (Number.isFinite(aNum) && Number.isFinite(bNum)) {
        return aNum - bNum;
      }
      if (Number.isFinite(aNum)) return -1;
      if (Number.isFinite(bNum)) return 1;
      return a.id.localeCompare(b.id);
    });
  }

  refresh() {
    const localEntries = this.loadEntriesFromLocal();
    this.layoutIds.set(localEntries);

    // Try to fetch the latest from the backend and merge display names.
    this.api.getLayouts().subscribe({
      next: layouts => {
        const apiEntries: LayoutEntry[] = layouts.map(l => ({
          id: l.name,
          name: l.displayName || `Layout ${l.name}`
        }));

        // Keep local display names if present, otherwise use API's.
        const merged = apiEntries.map(api => {
          const local = localEntries.find(e => e.id === api.id);
          return {
            id: api.id,
            name: local?.name ?? api.name
          };
        });

        // Add any local-only entries (not in API)
        const localOnly = localEntries.filter(e => !merged.some(m => m.id === e.id));

        this.layoutIds.set(this.sortEntries([...merged, ...localOnly]));
      },
      error: () => {
        // keep local entries if API fails
      }
    });
  }

  removeLayout(layoutId: string): void {
    // Only remove from local UI registry; do not delete from the database.
    this.layoutIds.update(current => current.filter(layout => layout.id !== layoutId));

    try {
      const store = JSON.parse(localStorage.getItem(this.STORAGE_KEY) || '{}');
      delete store[layoutId];
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(store));
    } catch {
      // ignore localStorage write errors
    }
  }
}
