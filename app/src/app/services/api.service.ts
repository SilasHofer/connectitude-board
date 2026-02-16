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

@Injectable({ providedIn: 'root' })
export class ApiService {
  // Works for both local dev (proxied) and production (same origin)
  private readonly baseUrl = '/api';

  constructor(private http: HttpClient) {}

  getMachines(): Observable<any> {
    return this.http.get(`${this.baseUrl}/machines`);
  }

  getCost(from?: string, to?: string): Observable<WasteStatusResponse> {
    let url = `${this.baseUrl}/cost`;

    if (from && to) {
      url += `?from=${from}&to=${to}`;
    }

    return this.http.get<WasteStatusResponse>(url);
  }

  getHealth(): Observable<any> {
    return this.http.get(`${this.baseUrl}/health`);
  }
}
