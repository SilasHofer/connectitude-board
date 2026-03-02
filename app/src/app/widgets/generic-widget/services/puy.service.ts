import { Injectable } from '@angular/core';
import { HttpClient, httpResource, HttpResourceRef } from '@angular/common/http';
import { Signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class PuyService {
  private readonly baseUrl = '/api';
  constructor(private http: HttpClient) {}

  producedUnits(nodeId: Signal<number | undefined>): HttpResourceRef<{ producedUnits: number; } | undefined> {
    return httpResource<{ producedUnits: number; }>(() => {
      const currentNodeId = nodeId();
      if (currentNodeId === undefined) {
        return undefined;
      }
      return `${this.baseUrl}/producedunits?nodeid=${currentNodeId}`;
    });
  }
}
