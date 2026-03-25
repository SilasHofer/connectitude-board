import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { WidgetStateService } from '../../services/widget-state.service';

@Injectable({ providedIn: 'root' })
export class GreenCrossStateService {
  private readonly widgetType = 'green-cross';

  constructor(private widgetStateService: WidgetStateService) {}

  get(boardId: string, widgetId: string): Observable<Record<string, number>> {
    return this.widgetStateService.get<Record<string, number>>(
      this.widgetType,
      boardId,
      widgetId
    );
  }

  save(boardId: string, widgetId: string, data: Record<string, number>): Observable<Record<string, number>> {
    return this.widgetStateService.save<Record<string, number>>(
      this.widgetType,
      boardId,
      widgetId,
      data
    );
  }
}