import { NgOptimizedImage } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { WIDGET_DATA } from '../widgets/widget-data';
import { ChipModule } from 'primeng/chip';
import { Location } from '@angular/common';

@Component({
  selector: 'app-widget-details',
  imports: [NgOptimizedImage, ButtonModule, ChipModule],
  templateUrl: './widget-details.html',
  styleUrl: './widget-details.scss',
})
export class WidgetDetails {

  // Get link to page user came from
  private location = inject(Location);
  goBack() { this.location.back(); }
  // Get widget name from URL path
  widgetNameFromPath = window.location.pathname.split('/').pop() || 'Unknown Widget';

  // Find widget in WIDGET_DATA by widget name
  widget = WIDGET_DATA.find(w => w.name === this.formattedWidgetName(this.widgetNameFromPath));

  formattedWidgetName(name: string): string {
    const acronyms: Record<string, string> = {
      sqcdp: 'SQCDP'
    };

    return name
      .split('-')
      .map(word => {
        const lower = word.toLowerCase();
        if (acronyms[lower]) return acronyms[lower];
        return word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join(' ');
  }
}
