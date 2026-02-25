import { Injectable, Signal } from '@angular/core';
import { HttpClient, httpResource, HttpResourceRef } from '@angular/common/http';

@Injectable({ providedIn: 'root' })
export class PuyService {
  private readonly baseUrl = '/api';
  constructor(private http: HttpClient) {}

  producedUnits(nodeId: Signal<number | undefined>): HttpResourceRef<{ producedUnits: number; } | undefined> {
    return httpResource<{ producedUnits: number; }>(() => {
      const id = nodeId();
      if (id === undefined) {
        return undefined;
      }

      return `${this.baseUrl}/producedunits?nodeid=${id}`;
    });
  }
}
