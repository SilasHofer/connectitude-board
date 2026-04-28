import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { BaseWidget } from 'gridstack/dist/angular';
import { KpiDataFacadeService } from '../../services/kpi-data-facade.service';
import { ProgressBarModule } from 'primeng/progressbar';

@Component({
  selector: 'app-generic-widget',
  standalone: true,
  templateUrl: './generic-widget.html',
  styleUrl: './generic-widget.scss',
  imports: [ProgressBarModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProducedUnits extends BaseWidget {
  readonly metricKey = input<string>('produced-units');
  readonly day = input<string>('yesterday');
  readonly nodeId = input<number | undefined>(undefined);
  readonly target = input<number>(1000);


  private kpiFacade = inject(KpiDataFacadeService);
  private kpiData = this.kpiFacade.getKpiData(this.metricKey, this.nodeId);

  readonly dayFormatted = computed(() => {
    if (!this.day()) return '';
    return this.day()
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  });

  readonly progressPercent = computed(() => {
    const produced = this.kpiData.current() ?? 0;


    if (this.target() <= 0) return 0;

    return Math.min(100, Math.round((produced / this.target()) * 100));
  });

  readonly displayPercent = computed(() => {
    const produced = this.kpiData.current() ?? 0;

    if (this.target() <= 0) return 0;

    return Math.round((produced / this.target()) * 100);
  });

  readonly view = computed(() => {
    const produced = this.kpiData.current();
    const previousProduced = this.kpiData.previous();
    const hasKpi = produced !== null;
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
      produced,
      previousProduced,
      trend: resolvedTrend,
      target,
      percent,
      displayPercent,
      trendIcon,
      trendAlt,
    };
  });
}
