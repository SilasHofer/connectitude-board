import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class WidgetStateService {
  private readonly baseUrl = '/api/widget-state';

  constructor(private http: HttpClient) {}

  get<T>(widgetType: string, boardId: string, widgetId: string): Observable<T> {
    return this.http.get<T>(
      `${this.baseUrl}/${encodeURIComponent(widgetType)}/${encodeURIComponent(boardId)}/${encodeURIComponent(widgetId)}`
    );
  }

  save<T>(widgetType: string, boardId: string, widgetId: string, data: T): Observable<T> {
    return this.http.put<T>(
      `${this.baseUrl}/${encodeURIComponent(widgetType)}/${encodeURIComponent(boardId)}/${encodeURIComponent(widgetId)}`,
      data
    );
  }

  delete(widgetType: string, boardId: string, widgetId: string): Observable<void> {
    return this.http.delete<void>(
      `${this.baseUrl}/${encodeURIComponent(widgetType)}/${encodeURIComponent(boardId)}/${encodeURIComponent(widgetId)}`
    );
  }
}