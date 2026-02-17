import { CommonModule } from '@angular/common';
import { Component, AfterViewInit, OnDestroy, Type, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GridStack, GridStackNode } from 'gridstack';
import { ProducedUnits } from '../widgets/produced-units/produced-units';

interface WidgetConfig {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  componentType?: string;
  inputs?: Record<string, any>;
}

interface DashboardLayout {
  widgets: WidgetConfig[];
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './dashboard-gridstack.html',
  styleUrl: './dashboard-gridstack.scss'
})
export class DashboardComponent implements AfterViewInit, OnDestroy {
  private grid?: GridStack;
  private readonly STORAGE_KEY = 'dashboard-layout';

  constructor(private cdr: ChangeDetectorRef) {}

  componentMap: Record<string, Type<unknown>> = {
    'produced-units': ProducedUnits,
  };

  widgetMetadata: Record<string, { label: string; defaultInputs?: any }> = {
    'produced-units': {
      label: 'Produced Units',
      defaultInputs: { nodeId: 18555, day: 'yesterday' }
    },
  };

  selectedWidgetType: string = '';
  private widgetCounter = 1;

  widgets: WidgetConfig[] = [];

  /**
   * Initiate grid after view
   */
  ngAfterViewInit() {
    this.loadLayoutData();
    this.updateWidgetCounter();
    this.cdr.detectChanges();

    setTimeout(() => {
      this.initGrid();
    }, 10);
  }

  /**
   * Initialize GridStack with options and event listeners
   */
  private initGrid() {
    this.grid = GridStack.init({
      column: 12,
      cellHeight: '80px',
      margin: 16,
      float: true,
      animate: false,
      resizable: {
        handles: 'se',
        autoHide: false,
      },
      disableResize: false,
      alwaysShowResizeHandle: true,
    }, '.grid-stack');

    this.grid.on('change', (event, items) => {
      this.onGridChange(items);
    });
  }

  /**
   * Clean up grid and event listeners on destroy
   */
  ngOnDestroy() {
    if (this.grid) {
      this.grid.off('change');
      this.grid.destroy(true);
    }
  }

  /**
   * Tell grid to update widget positions/sizes when they change
   * @param items Array of changed grid items with their new positions/sizes
   * @returns void
   */
  private onGridChange(items?: GridStackNode[]) {
    if (!items) return;

    items.forEach(item => {
      const widget = this.widgets.find(w => w.id === item.id);
      if (widget) {
        widget.x = item.x ?? widget.x;
        widget.y = item.y ?? widget.y;
        widget.w = item.w ?? widget.w;
        widget.h = item.h ?? widget.h;
      }
    });
  }

  /**
   * Save layout (to localStorage currently)
   */
  saveLayout() {
    const layout: DashboardLayout = {
      widgets: this.widgets.map(w => ({
        id: w.id,
        x: w.x,
        y: w.y,
        w: w.w,
        h: w.h,
        componentType: w.componentType,
        inputs: w.inputs
      }))
    };

    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(layout));
  }

  /**
   * Load and apply saved layout
   */
  loadLayout() {
    this.loadLayoutData();

    if (this.grid) {
      this.cdr.detectChanges();
      setTimeout(() => {
        this.widgets.forEach(widget => {
          const el = document.getElementById(widget.id);
          if (el) {
            this.grid?.update(el, widget);
          }
        });
      }, 100);
    }
  }

  /**
   * Load layout data (from localStorage currently)
   */
  private loadLayoutData() {
    try {
      const saved = localStorage.getItem(this.STORAGE_KEY);
      if (saved) {
        const layout: DashboardLayout = JSON.parse(saved);
        this.widgets = layout.widgets;
      }
    } catch (error) {
      console.error('Failed to load layout:', error);
    }
  }

  /**
   * Update widget counter to ensure new widgets get unique IDs after loading a layout with existing widgets
   */
  updateWidgetCounter() {
    const widgetNumbers = this.widgets
      .map(w => {
        const match = w.id.match(/widget-(\d+)/);
        return match ? parseInt(match[1], 10) : 0;
      })
      .filter(n => n > 0);

    if (widgetNumbers.length > 0) {
      this.widgetCounter = Math.max(...widgetNumbers) + 1;
    }
  }

  /**
   * Clear saved layout (from localStorage, for testing purposes)
   */
  clearLayout() {
    localStorage.removeItem(this.STORAGE_KEY);
  }

  /**
   * Get the component class for a given widget type key, used to dynamically render the correct component in the grid item
   *
   * @param componentType The key for widget type (e.g. 'produced-units')
   * @returns The Angular component class associated with the widget type, or null if not found
   */
  getComponentClass(componentType: string): Type<any> | null {
    return this.componentMap[componentType] || null;
  }

  /**
   * For dropdown to select widget type to add.
   *
   * @returns Array of available widget types with their keys and labels
   */
  getAvailableWidgetTypes() {
    return Object.keys(this.componentMap).map(key => ({
      key,
      label: this.widgetMetadata[key]?.label || key,
    }));
  }

  /**
   * Add widget to grid
   *
   * @returns void
   */
  addWidget() {
    if (!this.selectedWidgetType) return;

    const newWidget: WidgetConfig = {
      id: `widget-${this.widgetCounter++}`,
      x: 0,
      y: 0,
      w: 4,
      h: 3,
      componentType: this.selectedWidgetType,
      inputs: this.widgetMetadata[this.selectedWidgetType]?.defaultInputs || {}
    };

    this.widgets.push(newWidget);

    if (this.grid) {
      setTimeout(() => {
        this.grid?.makeWidget(`#${newWidget.id}`);
      }, 50);
    }

    this.selectedWidgetType = '';
  }
}
