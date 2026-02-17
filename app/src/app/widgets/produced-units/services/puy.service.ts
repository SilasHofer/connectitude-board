import { Injectable } from '@angular/core';
import { HttpClient, httpResource, HttpResourceRef } from '@angular/common/http';

@Injectable({ providedIn: 'root' })
export class PuyService {
  private readonly baseUrl = '/api';
  constructor(private http: HttpClient) {}

  producedUnits(nodeId: number | undefined): HttpResourceRef<{ producedUnits: number; } | undefined> {
    if (nodeId === undefined) {
      throw new Error('Node ID is required to fetch produced units');
    }
    return httpResource<{ producedUnits: number; }>(() => `${this.baseUrl}/producedunits?nodeid=${nodeId}`);
  }
}
