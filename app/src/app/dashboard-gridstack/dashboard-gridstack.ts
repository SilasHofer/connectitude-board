import { CommonModule } from '@angular/common';
import { AfterViewInit, ChangeDetectorRef, Component, OnDestroy, Type } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GridStack, GridStackNode } from 'gridstack';
import { Subscription } from 'rxjs';
import { ThreeWeekAttendanceComponent} from '../widgets/three-week-attendance/three-week-attendance';
import { WidgetDeleteService } from '../services/widget-delete.service';
import { LayoutActionsService } from '../services/layout-actions.service';
import { Todo } from '../widgets/todo/todo';
import { FiveS } from '../widgets/five-s/five-s';
import { CalendarComponent } from '../widgets/calendar/calendar';
import { ProducedUnits } from '../widgets/generic-widget/generic-widget';
import { GreenCross } from '../widgets/green-cross/greencross';

import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';

import { ActivatedRoute } from '@angular/router';
import { LayoutRegistryService} from '../services/layout-registry.service';

interface WidgetConfig {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  componentType?: string;
  inputs?: Record<string, any>;
  isLocked?: boolean;
}

interface DashboardLayout {
  widgets: WidgetConfig[];
}

type LayoutStore = Record<string, DashboardLayout>;

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogModule, ButtonModule],
  templateUrl: './dashboard-gridstack.html',
  styleUrl: './dashboard-gridstack.scss'
})
export class DashboardComponent implements AfterViewInit, OnDestroy {
  private grid?: GridStack;
  private deleteSub!: Subscription;
  private routeSub!: Subscription;

  private readonly STORAGE_KEY = 'dashboard-layouts';
  private isRebuilding = false;
  private suppressNextSave = false;

  constructor(
    private cdr: ChangeDetectorRef,
    private widgetDeleteService: WidgetDeleteService,
    private actions: LayoutActionsService,
    private route: ActivatedRoute,
    private registry: LayoutRegistryService
  ) {}


  componentMap: Record<string, Type<unknown>> = {
    'produced-units': ProducedUnits,
    'green-cross': GreenCross,
    'calendar': CalendarComponent,
    'three-week-attendance': ThreeWeekAttendanceComponent,
    'three-week-attendance-tasks': ThreeWeekAttendanceComponent,
    'todo': Todo,
    'five-s': FiveS,
  };

  widgetMetadata: Record<string, { label: string; defaultW?: number; defaultH?: number; defaultInputs?: any }> = {
    'produced-units': {
      label: 'Produced Units',
      defaultInputs: { metricKey: 'produced-units', nodeId: 18555, day: 'yesterday', target: 100000 },
      defaultW: 4,
      defaultH: 5.5,
    },
    'green-cross': {
      label: 'Green Cross',
      defaultW: 4,
      defaultH: 12,
    },
    'calendar-quality':  {
      label: 'Quality',
      defaultW: 4,
      defaultH: 10,
      defaultInputs: { type: 'Quality' }
    },
    'calendar-cost':     {
      label: 'Cost',
      defaultW: 4,
      defaultH: 10,
      defaultInputs: { type: 'Cost' }
    },
    'calendar-delivery': {
      label: 'Delivery',
      defaultW: 4,
      defaultH: 10,
      defaultInputs: { type: 'Delivery' }
    },
    'calendar-people':   {
      label: 'People',
      defaultW: 4,
      defaultH: 10,
      defaultInputs: { type: 'People' }
    },
    'three-week-attendance': {
      label: 'Three Week Attendance',
      defaultW: 10,
      defaultH: 7,
    },

    'three-week-attendance-tasks': {
      label: 'Three Week Attendance (with Tasks)',
      defaultW: 11,
      defaultH: 7,
      defaultInputs: { showTasks: true }
    },

    'todo': {
      label: 'TODO',
      defaultW: 10,
      defaultH: 4,
    },

    'five-s': {
      label: '5S',
      defaultW: 10,
      defaultH: 7,
    },
  };

  selectedWidgetType: string = '';
  selectedWidgetId: string | null = null;
  private widgetCounter = 1;

  widgets: WidgetConfig[] = [];

  loadDialogVisible = false;
  savedLayoutIds: string[] = [];

  currentLayoutId: string | null = null;

  ngAfterViewInit() {
    this.updateWidgetCounter();
    this.cdr.detectChanges();

    setTimeout(() => {
      this.initGrid();

      this.routeSub = this.route.paramMap.subscribe(params => {
        const paramId = params.get('layoutId');
        if (paramId) {
          const store = this.readStore();
          const layout = store[paramId];
          if (layout) {
            this.currentLayoutId = paramId;
            this.widgets = layout.widgets ?? [];
            this.selectedWidgetId = null;
            this.updateWidgetCounter();
            this.rebuildGridFromWidgets();
          }
        } else {
          this.rebuildGridFromWidgets();
        }
      });
    }, 10);

    this.deleteSub = this.widgetDeleteService.delete$.subscribe(() => {
      if (this.selectedWidgetId) {
        this.suppressNextSave = true;
        this.removeWidget(this.selectedWidgetId);
      }
    });
      this.actions.save$.subscribe(() => {
    this.saveLayout();
    });

    this.actions.load$.subscribe(() => {
      this.openLoadDialog();
    });
    this.actions.lock$.subscribe(() => {
      this.toggleLockAllWidgets();
    });
  }


  private initGrid() {
    this.grid = GridStack.init({
      column: 20,
      cellHeight: '55px',
      margin: 16,
      float: true,
      animate: false,
      resizable: {
        handles: 'se',
        autoHide: false,
      },
      disableResize: false,
      alwaysShowResizeHandle: true,
      removable: '#widget-trash',
    }, '.grid-stack');

    this.grid.on('change', (event, items) => {
      if (this.isRebuilding) return;
      this.onGridChange(items);
    });

    this.grid.on('removed', (event, items) => {
      if (this.isRebuilding) return;
      if (!items) return;

      (items as GridStackNode[]).forEach(item => {
        this.widgets = this.widgets.filter(w => w.id !== item.id);
      });

      this.selectedWidgetId = null;
    });
  }

  ngOnDestroy() {
    if (this.grid) {
      this.grid.off('change');
      this.grid.off('removed');
      this.grid.destroy(true);
    }
    this.deleteSub?.unsubscribe();
  }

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

  private syncWidgetsFromGrid() {
    if (!this.grid) return;

    const nodes = (this.grid as any).engine?.nodes as any[] | undefined;
    if (!nodes || nodes.length === 0) return;

    nodes.forEach(n => {
      const id = (n?.id ?? n?.el?.id) as string | undefined;
      if (!id) return;

      const widget = this.widgets.find(w => w.id === id);
      if (!widget) return;

      widget.x = n.x ?? widget.x;
      widget.y = n.y ?? widget.y;
      widget.w = n.w ?? widget.w;
      widget.h = n.h ?? widget.h;
    });
  }

  newLayout() {
    const store = this.readStore();
    this.currentLayoutId = this.getNextLayoutId(store);

    this.widgets = [];
    this.widgetCounter = 1;
    this.selectedWidgetId = null;

    this.rebuildGridFromWidgets();
    this.registry.refresh()
  }

  saveLayout() {
    const raw = localStorage.getItem(this.STORAGE_KEY);
    let store: LayoutStore;

    try {
      store = JSON.parse(raw || '{}');
    } catch {
      return;
    }

    if (!this.currentLayoutId) this.currentLayoutId = '1';

    const savingEmpty = this.widgets.length === 0;
    const exists = !!store[this.currentLayoutId];

    if (savingEmpty && exists) return;

    this.syncWidgetsFromGrid();

    store[this.currentLayoutId] = {
      widgets: this.widgets.map(w => ({
        id: w.id,
        x: w.x,
        y: w.y,
        w: w.w,
        h: w.h,
        componentType: w.componentType,
        inputs: w.inputs,
        isLocked: w.isLocked
      }))
    };

    this.writeStore(store);
    this.registry.refresh()
  }

  clearLayout() {
    localStorage.removeItem(this.STORAGE_KEY);
    this.savedLayoutIds = [];
    this.currentLayoutId = null;
    this.registry.refresh();
    window.location.reload();
  }

  openLoadDialog() {
    const store = this.readStore();
    this.savedLayoutIds = Object.keys(store).sort((a, b) => Number(a) - Number(b));
    this.loadDialogVisible = true;
  }

  selectLayout(id: string) {
    if (this.currentLayoutId === id) {
      this.loadDialogVisible = false;
      return;
    }

    const store = this.readStore();
    const layout = store[id];
    if (!layout) return;

    this.loadDialogVisible = false;
    this.currentLayoutId = id;

    this.widgets = layout.widgets ?? [];
    this.selectedWidgetId = null;
    this.updateWidgetCounter();
    this.rebuildGridFromWidgets();
  }

  private readStore(): LayoutStore {
    try {
      return JSON.parse(localStorage.getItem(this.STORAGE_KEY) || '{}');
    } catch {
      return {};
    }
  }

  private writeStore(store: LayoutStore) {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(store));
  }

  private getNextLayoutId(store: LayoutStore): string {
    const nums = Object.keys(store)
      .map(k => Number(k))
      .filter(n => Number.isFinite(n));

    return nums.length ? String(Math.max(...nums) + 1) : '1';
  }

  private rebuildGridFromWidgets() {
    if (!this.grid) return;

    this.isRebuilding = true;

    this.grid.removeAll(false);
    this.cdr.detectChanges();

    setTimeout(() => {
      this.widgets.forEach(w => {
        this.grid?.makeWidget(`#${w.id}`);
          if (w.isLocked) {

            const el = document.getElementById(w.id);

            if (el) {
              this.grid?.update(el, {
                locked: true,
                noMove: true,
                noResize: true
              });

              el.classList.add('locked');
            }

          }
      });
      this.isRebuilding = false;
    }, 50);
  }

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

  getComponentClass(componentType: string): Type<any> | null {
    if (componentType.startsWith('calendar-')) {
      return this.componentMap['calendar'] || null;
    }
    return this.componentMap[componentType] || null;
  }

  getAvailableWidgetTypes() {
    return Object.keys(this.widgetMetadata).map(key => ({
      key,
      label: this.widgetMetadata[key]?.label || key,
    }));
  }

  private getNextYPosition(): number {
    if (this.widgets.length === 0) return 0;
    return Math.max(...this.widgets.map(w => w.y + w.h));
  }

  addWidget() {
    if (!this.selectedWidgetType) return;

    const meta = this.widgetMetadata[this.selectedWidgetType];

    const newWidget: WidgetConfig = {
      id: `widget-${this.widgetCounter++}`,
      x: 0,
      y: this.getNextYPosition(),
      w: meta?.defaultW ?? 8,
      h: meta?.defaultH ?? 5,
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

  selectWidget(id: string) {
       
    if (this.grid?.opts.staticGrid) {
        return;
    }
    this.selectedWidgetId = this.selectedWidgetId === id ? null : id;
  }

  removeWidget(id: string) {
    const widget = this.widgets.find(w => w.id === id); // 🔹 find widget
    if(widget?.isLocked) {
      return;
    }
    const el = document.getElementById(id);
    if (el && this.grid) {
      this.grid.removeWidget(el, true);
    }
    
    this.widgets = this.widgets.filter(w => w.id !== id);
    this.selectedWidgetId = null;

    if (this.suppressNextSave) {
      this.suppressNextSave = false;
      return;
    }

    this.saveLayout();
  }
toggleLockAllWidgets() {

    if (!this.grid) return;
    if(this.grid.opts.staticGrid) {
      this.grid.setStatic(false);
    } else {
      this.grid.setStatic(true);
    }
    
  }
}
