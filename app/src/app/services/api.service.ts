import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface WasteStatusResponse {
  flag: string;
  totalWaste: number;
  eventCount: number;
  from: string;
  to: string;
}

export type DeliveryResponse = Record<string, number>;

export interface BoardLayoutWidgetDto {
  type: string | null;
  posX: number;
  posY: number;
  width: number;
  height: number;
  inputs?: Record<string, unknown>;
}

export interface BoardLayoutDto {
  name: string;
  companyName: string;
  widgets: BoardLayoutWidgetDto[];
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  // Works for both local dev (proxied) and production (same origin)
  private readonly baseUrl = '/api';

  constructor(private http: HttpClient) {}

  getMachines(): Observable<any> {
    return this.http.get(`${this.baseUrl}/machines`);
  }

  getQuality(nodeId: number, from: string): Observable<DeliveryResponse> {
    let url =  `${this.baseUrl}/quality?nodeId=${nodeId}&from=${from}`;

    return this.http.get<DeliveryResponse>(url);
  }

  getCost(from: string): Observable<DeliveryResponse> {
    let url = `${this.baseUrl}/cost?from=${from}`;

    return this.http.get<DeliveryResponse>(url);
  }

  getDelivery(nodeId: number, from: string): Observable<DeliveryResponse> {
    let url =  `${this.baseUrl}/delivery?nodeId=${nodeId}&from=${from}`;

    return this.http.get<DeliveryResponse>(url);
  }

  getHealth(): Observable<any> {
    return this.http.get(`${this.baseUrl}/health`);
  }

  getBoardLayouts(): Observable<BoardLayoutDto[]> {
    return this.http.get<BoardLayoutDto[]>(`${this.baseUrl}/BoardLayout`);
  }

  getBoardLayout(name: string): Observable<BoardLayoutDto> {
    return this.http.get<BoardLayoutDto>(`${this.baseUrl}/BoardLayout/${encodeURIComponent(name)}`);
  }

  createBoardLayout(layout: BoardLayoutDto): Observable<BoardLayoutDto> {
    return this.http.post<BoardLayoutDto>(`${this.baseUrl}/BoardLayout`, layout);
  }

  updateBoardLayout(name: string, layout: BoardLayoutDto): Observable<BoardLayoutDto> {
    return this.http.put<BoardLayoutDto>(`${this.baseUrl}/BoardLayout/${encodeURIComponent(name)}`, layout);
  }

  deleteBoardLayout(name: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/BoardLayout/${encodeURIComponent(name)}`);
  }
}
