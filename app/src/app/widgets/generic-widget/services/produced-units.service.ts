import { computed, Injectable } from '@angular/core';
import { HttpClient, httpResource, HttpResourceRef } from '@angular/common/http';
import { Signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ProducedUnitsService {
  private readonly baseUrl = '/api';
  constructor(private http: HttpClient) {}

  producedUnitsData(nodeId: Signal<number | undefined>) {
    const current = this.producedUnits(nodeId, 1);
    const previous = this.producedUnits(nodeId, 2);

    const trend = computed<'up' | 'down' | 'neutral'>(() => {
      if (!current.hasValue() || !previous.hasValue()) {
        return 'neutral';
      }

      const currentValue = current.value()?.producedUnits ?? 0;
      const previousValue = previous.value()?.producedUnits ?? 0;

      if (currentValue > previousValue) {
        return 'up';
      }

      if (currentValue < previousValue) {
        return 'down';
      }

      return 'neutral';
    });

    return { current, previous, trend };
  }

  producedUnits(nodeId: Signal<number | undefined>, daysAgo: number): HttpResourceRef<{ producedUnits: number; } | undefined> {
    return httpResource<{ producedUnits: number; }>(() => {
      const currentNodeId = nodeId();
      if (currentNodeId === undefined) {
        return undefined;
      }
      return `${this.baseUrl}/producedunits?nodeid=${currentNodeId}&daysago=${daysAgo}`;
    });
  }
}
