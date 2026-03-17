import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface WasteStatusResponse {
  flag: string;
  totalWaste: number;
  eventCount: number;
  from: string;
  to: string;
}

export type DeliveryResponse = Record<string, number>;

export interface LayoutWidgetDto {
  type: string | null;
  posX: number;
  posY: number;
  width: number;
  height: number;
  inputs?: Record<string, unknown>;
}

export interface LayoutDto {
  name: string;
  widgets: LayoutWidgetDto[];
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

  getLayouts(): Observable<LayoutDto[]> {
    return this.http.get<LayoutDto[]>(`${this.baseUrl}/layout`);
  }

  getLayout(name: string): Observable<LayoutDto> {
    return this.http.get<LayoutDto>(`${this.baseUrl}/layout/${encodeURIComponent(name)}`);
  }

  createLayout(layout: LayoutDto): Observable<LayoutDto> {
    return this.http.post<LayoutDto>(`${this.baseUrl}/layout`, layout);
  }

  updateLayout(name: string, layout: LayoutDto): Observable<LayoutDto> {
    return this.http.put<LayoutDto>(`${this.baseUrl}/layout/${encodeURIComponent(name)}`, layout);
  }

  deleteLayout(name: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/layout/${encodeURIComponent(name)}`);
  }
}
