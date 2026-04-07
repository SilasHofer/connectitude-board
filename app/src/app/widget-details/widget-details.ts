import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { WIDGET_DATA } from '../widgets/widget-data';
import { ChipModule } from 'primeng/chip';
import { Location } from '@angular/common';

@Component({
  selector: 'app-widget-details',
  imports: [ButtonModule, ChipModule],
  templateUrl: './widget-details.html',
  styleUrl: './widget-details.scss',
})
export class WidgetDetails {
  // Get link to page user came from
  private location = inject(Location);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  widgetNameFromPath = this.route.snapshot.paramMap.get('name') ?? '';
  widget = WIDGET_DATA.find(w => w.slug === this.widgetNameFromPath);

  goBack() {
    this.location.back();
  }

  goToSettings() {
    this.router.navigate(['/widget', this.widgetNameFromPath, 'settings']);
  }
}
