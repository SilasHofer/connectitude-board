import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class QrOverlayStateService {
  readonly visible = signal(false);

  show(): void {
    this.visible.set(true);
  }

  hide(): void {
    this.visible.set(false);
  }
}
