import {
  ApplicationRef,
  ComponentRef,
  createComponent,
  EnvironmentInjector,
  Injectable,
  Injector,
  Type
} from '@angular/core';
import { GridStack, GridStackOptions } from 'gridstack';

import { ThreeWeekAttendanceComponent } from '../widgets/three-week-attendance/three-week-attendance';
import { Todo } from '../widgets/todo/todo';
import { FiveS } from '../widgets/five-s/five-s';
import { CalendarComponent } from '../widgets/calendar/calendar';
import { ProducedUnits } from '../widgets/generic-widget/generic-widget';
import { LabelTextInput } from '../widgets/label-text-input/label-text-input';
import { GreenCross } from '../widgets/green-cross/greencross';
import { SqcdpOverviewComponent } from '../widgets/sqcdp-overview/sqcdp-overview';
import { FiveSCustomTasks } from '../widgets/five-s-custom-tasks/five-s';

export interface WidgetConfig {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  componentType?: string;
  inputs?: Record<string, any>;
}

export interface RenderResult {
  grid: GridStack;
  componentRefs: ComponentRef<any>[];
}

export interface LoadableWidget {
  isReady(): Promise<void>;
}

@Injectable({
  providedIn: 'root'
})
export class LayoutRendererService {
  // Centralized component map - single source of truth
  readonly componentMap: Record<string, Type<any>> = {
    'produced-units': ProducedUnits,
    'produced-units-today': ProducedUnits,
    'produced-units-yesterday': ProducedUnits,
    'green-cross': GreenCross,
    'sqcdp': SqcdpOverviewComponent,
    // Backwards compatibility for older layouts
    'sqcdp-overview': SqcdpOverviewComponent,
    'calendar': CalendarComponent,
    'three-week-attendance': ThreeWeekAttendanceComponent,
    'three-week-attendance-tasks': ThreeWeekAttendanceComponent,
    'three-week-attendance-roles': ThreeWeekAttendanceComponent,
    'three-week-attendance-roles+tasks': ThreeWeekAttendanceComponent,
    'todo': Todo,
    'five-s': FiveS,
    'five-s-custom-tasks': FiveSCustomTasks,
    'label-text-input': LabelTextInput,
  };

  constructor(
    private injector: Injector,
    private appRef: ApplicationRef,
    private environmentInjector: EnvironmentInjector
  ) {
  }

  renderLayout(
    container: HTMLElement,
    widgets: WidgetConfig[],
    gridOptions?: Partial<GridStackOptions>
  ): RenderResult {
    const componentRefs: ComponentRef<any>[] = [];

    // Initialize GridStack
    const grid = GridStack.init({
      column: 20,
      cellHeight: '55px',
      margin: 16,
      float: true,
      animate: false,
      ...gridOptions
    }, container);

    // Create widgets
    widgets.forEach(widget => {
      const contentEl = document.createElement('div');
      contentEl.className = 'grid-stack-item-content';
      contentEl.style.overflow = 'hidden';
      contentEl.style.width = '100%';
      contentEl.style.height = '100%';
      contentEl.style.position = 'relative';

      // Get component type
      let componentType = widget.componentType || '';
      if (componentType.startsWith('calendar-')) {
        componentType = 'calendar';
      }

      const ComponentClass = this.componentMap[componentType];

      if (ComponentClass) {
        try {
          // Create component dynamically
          const componentRef = createComponent(ComponentClass, {
            environmentInjector: this.environmentInjector,
            elementInjector: this.injector
          });

          // Set inputs (supports both signal-based and traditional inputs)
          if (widget.inputs) {
            Object.keys(widget.inputs).forEach(key => {
              try {
                // Try signal-based input method first (Angular 17+)
                componentRef.setInput(key, widget.inputs![key]);
              } catch {
                // Fallback to direct property assignment for traditional @Input
                if (componentRef.instance && key in componentRef.instance) {
                  (componentRef.instance as any)[key] = widget.inputs![key];
                }
              }
            });
          }

          // Trigger change detection
          componentRef.changeDetectorRef.detectChanges();

          // Attach to DOM
          this.appRef.attachView(componentRef.hostView);
          const componentElement = (componentRef.hostView as any).rootNodes[0] as HTMLElement;
          componentElement.style.width = '100%';
          componentElement.style.height = '100%';
          contentEl.appendChild(componentElement);

          componentRefs.push(componentRef);
        } catch (error) {
          console.error('Error creating component:', error);
          contentEl.innerHTML = '<div style="padding: 8px;">Error loading widget</div>';
        }
      } else {
        contentEl.innerHTML = `<div style="padding: 8px;">${ widget.componentType || 'Unknown Widget' }</div>`;
      }

      // Create wrapper element for GridStack
      const widgetEl = document.createElement('div');
      widgetEl.className = 'grid-stack-item';
      widgetEl.setAttribute('gs-x', String(widget.x));
      widgetEl.setAttribute('gs-y', String(widget.y));
      widgetEl.setAttribute('gs-w', String(widget.w));
      widgetEl.setAttribute('gs-h', String(widget.h));
      widgetEl.setAttribute('gs-id', widget.id);
      widgetEl.id = widget.id;

      widgetEl.appendChild(contentEl);
      container.appendChild(widgetEl);
    });

    // Make all widgets
    const widgetElements = container.querySelectorAll('.grid-stack-item');
    widgetElements.forEach(el => {
      grid.makeWidget(el as HTMLElement);
    });

    return {grid, componentRefs};
  }

  cleanupComponents(componentRefs: ComponentRef<any>[]): void {
    componentRefs.forEach(ref => {
      try {
        this.appRef.detachView(ref.hostView);
        ref.destroy();
      } catch (e) {
        console.error('Error cleaning up component:', e);
      }
    });
  }
}
