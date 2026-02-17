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
}
