import { computed, Injectable, Signal } from '@angular/core';
import { HttpClient, httpResource, HttpResourceRef } from '@angular/common/http';

@Injectable({ providedIn: 'root' })
export class ProducedUnitsService {
  private readonly baseUrl = '/api';

  constructor(private http: HttpClient) {
  }

  producedUnitsData(nodeId: Signal<number | undefined>, daysAgo: Signal<number>) {
    const current = this.producedUnits(nodeId, daysAgo);
    const previous = this.producedUnits(nodeId, computed(() => daysAgo() + 1));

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

    return {current, previous, trend};
  }

  producedUnits(nodeId: Signal<number | undefined>, daysAgo: Signal<number>): HttpResourceRef<{
    producedUnits: number;
  } | undefined> {
    return httpResource<{ producedUnits: number; }>(() => {
      const currentNodeId = nodeId();
      if (currentNodeId === undefined) {
        return undefined;
      }
      return `${ this.baseUrl }/producedunits?nodeid=${ currentNodeId }&daysago=${ daysAgo() }`;
    });
  }
}
