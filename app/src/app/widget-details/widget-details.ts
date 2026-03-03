import { NgOptimizedImage } from '@angular/common';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { WIDGET_DATA } from '../widgets/widget-data';
import { ChipModule } from 'primeng/chip';

@Component({
  selector: 'app-widget-details',
  imports: [RouterLink, NgOptimizedImage, ButtonModule, ChipModule],
  templateUrl: './widget-details.html',
  styleUrl: './widget-details.scss',
})
export class WidgetDetails {
  // Get link to page user came from
  // referrer = document.referrer.toString() || '/home';
  referrer = "/add_widget"
  // Get widget name from URL path
  widgetNameFromPath = window.location.pathname.split('/').pop() || 'Unknown Widget';

  // Find widget in WIDGET_DATA by widget name
  widget = WIDGET_DATA.find(w => w.name === this.formattedWidgetName(this.widgetNameFromPath));

  formattedWidgetName(name: string): string {
    return name
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
  }
}
