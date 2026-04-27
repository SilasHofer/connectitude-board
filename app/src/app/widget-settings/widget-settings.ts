import { CommonModule, Location } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import {
  AfterViewInit,
  ApplicationRef,
  Component,
  ComponentRef,
  createComponent,
  ElementRef,
  EnvironmentInjector,
  inject,
  Injector,
  OnDestroy,
  OnInit,
  ViewChild
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { LayoutRendererService } from '../services/layout-renderer.service';
import { PendingWidgetService } from '../services/pending-widget.service';
import { Widget, WIDGET_DATA } from '../widgets/widget-data';
import { WidgetFieldsComponent } from '../components/widget-fields/widget-fields';

export const WIDGET_METADATA: Record<string, {
  defaultW?: number;
  defaultH?: number;
  inputs?: Record<string, InputMeta>

}> = {
  'produced-units-today': {
    inputs: {
      metricKey: {value: 'produced-units', editable: false},
      nodeId: 18555,
      day: {value: 'today', editable: false},
      daysAgo: 0,
      target: 90000
    }, defaultW: 4, defaultH: 4.7

  },
  'produced-units-yesterday': {
    inputs: {
      metricKey: {value: 'produced-units', editable: false},
      nodeId: 18555,
      day: {value: 'yesterday', editable: false},
      daysAgo: 1,
      target: 90000
    }, defaultW: 4, defaultH: 4.7

  },
  'green-cross': {inputs: {commentToggle: true}, defaultW: 4, defaultH: 12},
  'calendar-quality': {
    inputs: {
      commentToggle: true,
      useApi: true,
      type: {value: 'Quality', editable: false},
      nodeId: 18555,
      thresholdBad: 80,
      thresholdGood: 100,
      colorGood: '#82C341',
      colorOk: '#FFEE00',
      colorBad: '#EF5350'
    }, defaultW: 4, defaultH: 10

  }, 'calendar-cost': {
    inputs: {
      commentToggle: true,
      useApi: true,
      type: {value: 'Cost', editable: false},
      thresholdBad: 80,
      thresholdGood: 100,
      colorGood: '#82C341',
      colorOk: '#FFEE00',
      colorBad: '#EF5350'
    }, defaultW: 4, defaultH: 10

  }, 'calendar-delivery': {
    inputs: {
      commentToggle: true,
      useApi: true,
      type: {value: 'Delivery', editable: false},
      nodeId: 18555,
      thresholdBad: 80,
      thresholdGood: 100,
      colorGood: '#82C341',
      colorOk: '#FFEE00',
      colorBad: '#EF5350'
    }, defaultW: 4, defaultH: 10
  },
  'calendar-people': {
    inputs: {
      commentToggle: true,
      useApi: true,
      type: {value: 'People', editable: false},
      nodeId: 18555,
      thresholdBad: 80,
      thresholdGood: 100,
      colorGood: '#82C341',
      colorOk: '#FFEE00',
      colorBad: '#EF5350'
    }, defaultW: 4, defaultH: 10
  },
  'sqcdp': {
    defaultW: 20,
    defaultH: 12,
    inputs: {
      nodeId: 18555,
      thresholdBad: 80,
      thresholdGood: 100,
      useApi: true,
      colorOverrideEnabled: { value: false, editable: false },
      colorGood: '#82C341',
      colorOk: '#FFEE00',
      colorBad: '#EF5350',
      commentToggle: true
    }
  },
  'three-week-attendance': {inputs: {showTasks: true, showRoles: true}, defaultW: 16, defaultH: 7},
  'todo': {defaultW: 10, defaultH: 4},
  'five-s': {defaultW: 10, defaultH: 7},
  'five-s-custom-tasks': {defaultW: 10, defaultH: 7},
  'label-text-input': {inputs: {label: 'Label', value: '', fontSize: 14}, defaultW: 6, defaultH: 3},
};

export interface InputField {
  key: string;
  type: 'text' | 'number' | 'boolean' | 'color';
  value: any;
  editable: any;
  step?: number;
}

type InputMeta =
  | string
  | number
  | boolean
  | { value: string | number | boolean; editable?: boolean };

export const stepMap: Record<string, number> = {
  target: 1000,
};

@Component({
  selector: 'app-widget-settings',
  standalone: true,
  imports: [CommonModule, WidgetFieldsComponent, ButtonModule],
  templateUrl: './widget-settings.html',
  styleUrl: './widget-settings.scss',
})
export class WidgetSettings implements OnInit, AfterViewInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private location = inject(Location);
  private pendingWidgetService = inject(PendingWidgetService);
  private layoutRenderer = inject(LayoutRendererService);
  private appRef = inject(ApplicationRef);
  private environmentInjector = inject(EnvironmentInjector);
  private injector = inject(Injector);

  @ViewChild('previewContainer') previewContainer!: ElementRef<HTMLDivElement>;
  @ViewChild(WidgetFieldsComponent) widgetFields!: WidgetFieldsComponent;

  widget?: Widget;
  widgetName = '';

  previewWidth = 0;
  previewHeight = 0;
  previewScale = 1;

  private readonly MAX_PREVIEW_W = 1100;
  private readonly MAX_PREVIEW_H = 600;

  private previewRef?: ComponentRef<any>;

  popupVisible = false;
  popupPosition = {x: 0, y: 0};

  goBack() {
    this.location.back();
  }

  ngOnInit() {
    this.widgetName = this.route.snapshot.paramMap.get('name') ?? '';
    this.widget = WIDGET_DATA.find(w => w.slug === this.widgetName);

    this.computePreview();
  }

  ngAfterViewInit() {
    this.renderPreview();
  }

  ngOnDestroy() {
    this.destroyPreview();
  }

  private getComponentType() {
    let componentType = this.widgetName;
    if (componentType.startsWith('calendar-')) componentType = 'calendar';
    return this.layoutRenderer.componentMap[componentType];
  }

  private getCurrentInputs(): Record<string, any> {
    const fields = this.widgetFields?.fields ?? [];
    const colorOverrideEnabled = this.widgetFields?.colorOverrideEnabled ?? false;
    if (!fields.length) return {};

    return {
      ...Object.fromEntries(fields.map(f => [f.key, f.value])),
      colorOverrideEnabled,
    };
  }

  private destroyPreview() {
    if (this.previewRef) {
      this.appRef.detachView(this.previewRef.hostView);
      this.previewRef.destroy();
      this.previewRef = undefined;
    }
  }

  renderPreview() {
    if (!this.previewContainer) return;
    const ComponentClass = this.getComponentType();
    if (!ComponentClass) return;

    this.destroyPreview();

    const container = this.previewContainer.nativeElement;
    container.innerHTML = '';

    this.previewRef = createComponent(ComponentClass, {
      environmentInjector: this.environmentInjector,
      elementInjector: this.injector,
    });

    const inputs = this.getCurrentInputs();
    Object.entries(inputs).forEach(([key, val]) => {
      try {
        this.previewRef!.setInput(key, val);
      } catch {
        (this.previewRef!.instance as any)[key] = val;
      }
    });

    this.previewRef.changeDetectorRef.detectChanges();
    this.appRef.attachView(this.previewRef.hostView);

    const el = (this.previewRef.hostView as any).rootNodes[0] as HTMLElement;
    container.appendChild(el);
  }

  addWidget(event: MouseEvent) {
    const meta = WIDGET_METADATA[this.widgetName];
    const fields = this.widgetFields?.fields ?? [];
    const colorOverrideEnabled = this.widgetFields?.colorOverrideEnabled ?? false;
    const inputs = fields.length
      ? {
        ...Object.fromEntries(fields.map(f => [f.key, f.value])),
        colorOverrideEnabled,
      }
      : undefined;

    this.pendingWidgetService.enqueue({
      componentType: this.widgetName,
      inputs,
      defaultW: meta?.defaultW,
      defaultH: meta?.defaultH,
    });

    const lastLayoutId = this.pendingWidgetService.getLastLayoutId();
    if (lastLayoutId) {
      this.router.navigate(['/dashboard', lastLayoutId]);
      return;
    }

    this.router.navigate(['/dashboard']);
  }

  private computePreview() {
    const CELL_H = 55;
    const CELL_W = 55;
    const MARGIN = 16;
    const meta = WIDGET_METADATA[this.widgetName];

    this.previewWidth = (meta?.defaultW ?? 4) * (CELL_W + MARGIN) - MARGIN;
    this.previewHeight = (meta?.defaultH ?? 4) * (CELL_H + MARGIN) - MARGIN;

    const scaleX = this.MAX_PREVIEW_W / this.previewWidth;
    const scaleY = this.MAX_PREVIEW_H / this.previewHeight;
    this.previewScale = Math.min(1, scaleX, scaleY);
  }
}
