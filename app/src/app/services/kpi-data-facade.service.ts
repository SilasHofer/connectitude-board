import { computed, Injectable, Signal } from '@angular/core';
import { ProducedUnitsService } from '../widgets/generic-widget/services/produced-units.service';

type KpiTrend = 'up' | 'down' | 'neutral';

@Injectable({ providedIn: 'root' })
export class KpiDataFacadeService {
  constructor(private producedUnitsService: ProducedUnitsService) {}

  getKpiData(metricKey: Signal<string>, nodeId: Signal<number | undefined>, daysAgo: Signal<number> = computed(() => 0)) {
    const producedUnitsData = this.producedUnitsService.producedUnitsData(nodeId, daysAgo);

    const current = computed<number | null>(() => {
      switch (metricKey()) {
        case 'produced-units':
          return producedUnitsData.current.hasValue()
            ? (producedUnitsData.current.value()?.producedUnits ?? 0)
            : null;
        default:
          return null;
      }
    });

    const previous = computed<number | null>(() => {
      switch (metricKey()) {
        case 'produced-units':
          return producedUnitsData.previous.hasValue()
            ? (producedUnitsData.previous.value()?.producedUnits ?? 0)
            : null;
        default:
          return null;
      }
    });

    const trend = computed<KpiTrend>(() => {
      const currentValue = current();
      const previousValue = previous();

      if (currentValue === null || previousValue === null) {
        return 'neutral';
      }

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
}
