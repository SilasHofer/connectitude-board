import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { DataViewModule } from 'primeng/dataview';

interface Widget {
  id: string;
  name: string;
  preview: string;
  description?: string;
}

interface PlacedWidget extends Widget {
  x: number;
  y: number;
}

@Component({
  selector: 'add-widget',
  imports: [CommonModule, DialogModule, ButtonModule, DataViewModule],
  templateUrl: './add_widget.html',
  styleUrls: ['./add_widget.scss'],
})
export class AddWidgetComponent {
  visible: boolean = false;
  awaitingPlacement: Widget | null = null;
  placementMessage: string | null = null;

  widgets: Widget[] = [
    { id: '1', name: 'Widget 1', preview: 'Widget Preview' },
    { id: '2', name: 'Widget 2', preview: 'Widget Preview' },
    { id: '3', name: 'Widget 3', preview: 'Widget Preview' },
    { id: '4', name: 'Widget 4', preview: 'Widget Preview' },
    { id: '5', name: 'Widget 5', preview: 'Widget Preview' },
    { id: '6', name: 'Widget 6', preview: 'Widget Preview' },
  ];

  placedWidgets: PlacedWidget[] = [];

  showDialog() {
    this.visible = true;
  }

  selectWidget(widget: Widget) {
    this.visible = false;
    this.awaitingPlacement = widget;
    this.placementMessage = `Click anywhere on the screen to place "${widget.name}"`;
  }

  onScreenClick(event: MouseEvent) {
    if (!this.awaitingPlacement) return;

    const placed: PlacedWidget = {
      ...this.awaitingPlacement,
      x: event.clientX,
      y: event.clientY,
    };

    this.placedWidgets.push(placed);

    setTimeout(() => {
      this.placementMessage = null;
    }, 3000);

    this.awaitingPlacement = null;
  }
}
