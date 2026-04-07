import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface SqcdpCommentTask {
  id: string;
  title: string;
  description: string;
  dayKey: string;
  order: number;
  createdAt: string;
}

@Injectable({providedIn: 'root'})
export class SqcdpCommentsService {
  private readonly baseUrl = '/api/sqcdpcomments';

  constructor(private http: HttpClient) {
  }

  getComments(widgetType: string): Observable<SqcdpCommentTask[]> {
    return this.http.get<SqcdpCommentTask[]>(`${ this.baseUrl }/${ encodeURIComponent(widgetType) }`);
  }

  saveComments(widgetType: string, tasks: SqcdpCommentTask[]): Observable<void> {
    return this.http.put<void>(`${ this.baseUrl }/${ encodeURIComponent(widgetType) }`, tasks);
  }
}
