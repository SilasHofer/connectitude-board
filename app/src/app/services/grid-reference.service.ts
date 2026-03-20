import { Injectable } from '@angular/core';
import { GridStack } from 'gridstack';

/**
 * Holds a reference to the active GridStack instance so that
 * services outside the dashboard component can call GridStack APIs
 * (e.g. board-remote-handler uses it to move widgets via the remote).
 */
@Injectable({ providedIn: 'root' })
export class GridReferenceService {
  private _grid: GridStack | null = null;

  setGrid(grid: GridStack | null): void {
    this._grid = grid;
  }

  getGrid(): GridStack | null {
    return this._grid;
  }
}
