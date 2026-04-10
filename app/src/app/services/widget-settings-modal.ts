import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class WidgetSettingsModalService {
  private openWidgetIdSubject = new BehaviorSubject<string | null>(null);
  openWidgetId$ = this.openWidgetIdSubject.asObservable();

  open(widgetId: string): void {
    this.openWidgetIdSubject.next(widgetId);
  }

  close(): void {
    this.openWidgetIdSubject.next(null);
  }

  closeAll(): void {
    this.openWidgetIdSubject.next(null);
  }

  isOpen(widgetId: string | null | undefined): boolean {
    return !!widgetId && this.openWidgetIdSubject.value === widgetId;
  }
}
