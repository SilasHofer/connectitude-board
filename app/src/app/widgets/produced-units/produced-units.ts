import { Component, computed, inject, input } from '@angular/core';
import { BaseWidget } from 'gridstack/dist/angular';
import { PuyService } from './services/puy.service';

@Component({
  selector: 'app-produced-units',
  standalone: true,
  templateUrl: './produced-units.html',
  styleUrl: './produced-units.scss',
})
export class ProducedUnits extends BaseWidget {
  readonly day = input<string>('yesterday'); // Signal input (reactive)
  readonly nodeId = input<number | undefined>(undefined); // Signal input (reactive)

  private kpiService = inject(PuyService);
  kpi = this.kpiService.producedUnits(this.nodeId() || 18555);

  readonly dayFormatted = computed(() => {
    if (!this.day()) return '';

      // Capitalize the first letter of every word in the day string
    return this.day().split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
  });
}
