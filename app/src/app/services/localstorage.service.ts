import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class OpenLayoutsService {
  private _openLayouts$ = new BehaviorSubject<{ id: string; name: string }[]>(this.loadFromStorage());

  // Expose as observable
  readonly openLayouts$ = this._openLayouts$.asObservable();

  private loadFromStorage(): { id: string; name: string }[] {
    const stored = localStorage.getItem('openlayouts');
    return stored ? JSON.parse(stored) : [];
  }

  addLayout(layout: { id: string; name: string; }): void {
    const current = this._openLayouts$.getValue();
    this.set([...current, layout]);
  }

  updateLayoutName(id: string, name: string): void {
    const current = this._openLayouts$.getValue();
    this.set(current.map(l => l.id === id ? { ...l, name } : l));
  }

  set(layouts: { id: string; name: string; }[]): void {
    localStorage.setItem('openlayouts', JSON.stringify(layouts));
    this._openLayouts$.next(layouts);
  }

  remove(): void {
    if (this._openLayouts$.getValue().length === 0) return;
    localStorage.removeItem('openlayouts');
    this._openLayouts$.next([]);
  }
}
