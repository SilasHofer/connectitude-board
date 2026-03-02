import { Component, computed, inject, input } from '@angular/core';
import { BaseWidget } from 'gridstack/dist/angular';
import { PuyService } from './services/puy.service';
import { ProgressBarModule } from 'primeng/progressbar';

@Component({
  selector: 'app-generic-widget',
  standalone: true,
  templateUrl: './generic-widget.html',
  styleUrl: './generic-widget.scss',
  imports: [ProgressBarModule]
})
export class ProducedUnits extends BaseWidget {
  readonly day = input<string>('yesterday');
  readonly nodeId = input<number | undefined>(undefined);
  readonly trendUp = input<boolean>(true);

  private kpiService = inject(PuyService);
  kpi = this.kpiService.producedUnits(this.nodeId);

  readonly dayFormatted = computed(() => {
    if (!this.day()) return '';
    return this.day()
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  });

  readonly progressPercent = computed(() => {
    const produced = this.kpi.hasValue() ? (this.kpi.value()!.producedUnits ?? 0) : 0;

    const target = 100000; // <-- set this to whatever target you want

    if (target <= 0) return 0;

    return Math.min(100, Math.round((produced / target) * 100));
  });

  readonly view = computed(() => {
    const hasKpi = this.kpi.hasValue();
    const produced = hasKpi ? (this.kpi.value()!.producedUnits ?? 0) : null;
    const target = 100000;
    const percent = target > 0 && produced !== null
      ? Math.min(100, Math.round((produced / target) * 100))
      : 0;
    const trendIcon = this.trendUp() ? '/icons/up-trend-icon.png' : '/icons/down-trend-icon.png';
    const trendAlt = this.trendUp() ? 'up trend' : 'down trend';

    return {
      hasKpi,
      produced,
      target,
      percent,
      trendIcon,
      trendAlt,
    };
  });
}
