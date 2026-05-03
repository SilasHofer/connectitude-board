import { Component, computed, inject, input } from '@angular/core';
import { BaseWidget } from 'gridstack/dist/angular';
import { KpiDataFacadeService } from '../../services/kpi-data-facade.service';
import { ProgressBarModule } from 'primeng/progressbar';

@Component({
  selector: 'app-generic-widget',
  standalone: true,
  templateUrl: './generic-widget.html',
  styleUrl: './generic-widget.scss',
  imports: [ProgressBarModule]
})
export class ProducedUnits extends BaseWidget {
  readonly metricKey = input<string>('produced-units');
  readonly day = input<string>('today');
  readonly daysAgo = input<number>(0);
  readonly nodeId = input<number | undefined>(undefined);
  readonly target = input<number>(1000);
  readonly widgetId = input<string>('');
  readonly boardId = input<string>('');

  private kpiFacade = inject(KpiDataFacadeService);
  private kpiData = this.kpiFacade.getKpiData(this.metricKey, this.nodeId, this.daysAgo);

  readonly dayFormatted = computed(() => {
    if (!this.day()) return '';
    return this.day()
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  });

  readonly displayedValue = computed(() => this.kpiData.current());

  readonly previousValue = computed(() => this.kpiData.previous());

  readonly previousLabel = computed(() => {
    const rawDay = this.day()?.toLowerCase();
    if (rawDay === 'today' || rawDay === 'yesterday') {
      return '';
    }
    return 'Previous';
  });

  readonly progressPercent = computed(() => {
    const value = this.displayedValue() ?? 0;
    if (this.target() <= 0) return 0;
    return Math.min(100, Math.round((value / this.target()) * 100));
  });

  readonly displayPercent = computed(() => {
    const value = this.displayedValue() ?? 0;
    if (this.target() <= 0) return 0;
    return Math.round((value / this.target()) * 100);
  });

  readonly view = computed(() => {
    const value = this.displayedValue();
    const previousValue = this.previousValue();
    const hasKpi = value !== null;
    const target = this.target();
    const percent = this.progressPercent();
    const displayPercent = this.displayPercent();
    const resolvedTrend = this.kpiData.trend();

    const trendIcon = resolvedTrend === 'up'
      ? '/icons/up-trend-icon.png'
      : resolvedTrend === 'down'
        ? '/icons/down-trend-icon.png'
        : '/icons/same-trend-icon.png';

    const trendAlt = resolvedTrend === 'up'
      ? 'up trend'
      : resolvedTrend === 'down'
        ? 'down trend'
        : 'neutral trend';

    return {
      hasKpi,
      value,
      previousValue,
      previousLabel: this.previousLabel(),
      trend: resolvedTrend,
      target,
      percent,
      displayPercent,
      trendIcon,
      trendAlt,
      title: this.dayFormatted()
        ? `Units Produced ${this.dayFormatted()}`
        : 'Units Produced'
    };
  });
}
