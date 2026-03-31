import { CommonModule, Location } from '@angular/common';
import { AfterViewInit, ApplicationRef, Component, ComponentRef, ElementRef, EnvironmentInjector, Injector, OnDestroy, OnInit, ViewChild, createComponent, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { ApiService } from '../services/api.service';
import { LayoutRendererService } from '../services/layout-renderer.service';
import { PendingWidgetService } from '../services/pending-widget.service';
import { WIDGET_DATA, Widget } from '../widgets/widget-data';

const WIDGET_METADATA: Record<string,  { defaultW?: number; defaultH?: number; inputs?: Record<string, InputMeta> }> = {
  'produced-units':                    { inputs: { metricKey: { value: 'produced-units', editable: false }, nodeId: 18555, day: { value: 'yesterday', editable: false }, target: 90000 }, defaultW: 4, defaultH: 4.7 },
  'green-cross':                       { inputs: { commentToggle: true }, defaultW: 4, defaultH: 12 },
  'calendar-quality':                  { inputs: { commentToggle: true, type: { value: 'Quality', editable: false }, nodeId: 18555, thresholdBad: 80, thresholdGood: 100, colorGood: '#82C341', colorOk: '#FFEE00', colorBad: '#EF5350', useApi: true }, defaultW: 4, defaultH: 10 },
  'calendar-cost':                     { inputs: { commentToggle: true, type: { value: 'Cost', editable: false }, thresholdBad: 80, thresholdGood: 100, colorGood: '#82C341', colorOk: '#FFEE00', colorBad: '#EF5350', useApi: true }, defaultW: 4, defaultH: 10 },
  'calendar-delivery':                 { inputs: { commentToggle: true, type: { value: 'Delivery', editable: false }, nodeId: 18555, thresholdBad: 80, thresholdGood: 100, colorGood: '#82C341', colorOk: '#FFEE00', colorBad: '#EF5350', useApi: true }, defaultW: 4, defaultH: 10 },
  'calendar-people':                   { inputs: { commentToggle: true, type: { value: 'People', editable: false }, nodeId: 18555, thresholdBad: 80, thresholdGood: 100, colorGood: '#82C341', colorOk: '#FFEE00', colorBad: '#EF5350', useApi: true }, defaultW: 4, defaultH: 10 },
  'sqcdp':                             { defaultW: 20, defaultH: 12 },
  'three-week-attendance':             { inputs: { showTasks: true, showRoles: true }, defaultW: 16, defaultH: 7 },
  'todo':                              { defaultW: 10, defaultH: 4 },
  'five-s':                            { defaultW: 10, defaultH: 7 },
  'five-s-custom-tasks':               { defaultW: 10, defaultH: 7 },
  'label-text-input':                  { inputs: { label: 'Label', value: '' }, defaultW: 6, defaultH: 3 },
};

interface InputField {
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

const stepMap: Record<string, number> = {
  target: 1000,
};

@Component({
  selector: 'app-widget-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, ButtonModule, InputTextModule, InputNumberModule, CheckboxModule],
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
  private api = inject(ApiService);

  @ViewChild('previewContainer') previewContainer!: ElementRef<HTMLDivElement>;

  widget?: Widget;
  widgetName = '';
  fields: InputField[] = [];
  hasSettings = false;
  machines: any[] = [];

  previewWidth = 0;
  previewHeight = 0;
  previewScale = 1;

  private readonly MAX_PREVIEW_W = 1100;
  private readonly MAX_PREVIEW_H = 600;

  private previewRef?: ComponentRef<any>;

  popupVisible = false;
  popupPosition = {x: 0, y: 0};

  colorOverrideEnabled = false;

  goBack() {
    this.location.back();
  }

  ngOnInit() {
    this.widgetName = this.route.snapshot.paramMap.get('name') ?? '';
    this.widget = WIDGET_DATA.find(w => w.slug === this.widgetName);
    const meta = WIDGET_METADATA[this.widgetName];
    const defaults = meta?.inputs ?? {};

    this.computePreview();

    this.hasSettings = Object.keys(defaults).length > 0;

    this.fields = Object.entries(defaults).map(([key, val]) => {
      let fieldValue: string | number | boolean;
      let editable = true;

      if (typeof val === 'object' && val !== null && 'value' in val) {
        fieldValue = val.value;
        if ('editable' in val) editable = val.editable!;
      } else {
        fieldValue = val as string | number | boolean;
      }

      return {
        key,
        type: typeof fieldValue === 'boolean' ? 'boolean'
          : typeof fieldValue === 'number' ? 'number'
            : /^#[0-9a-fA-F]{3,6}$/.test(fieldValue) ? 'color'
              : 'text',
        value: fieldValue,
        editable,
        step: stepMap[key] ?? 1,
      };
    });

    if (this.fields.some(f => f.key === 'nodeId')) {
      this.api.getMachines().subscribe(machines => {
        this.machines = Array.isArray(machines) ? machines : [];
        const nodeIdField = this.fields.find(f => f.key === 'nodeId');
        if (nodeIdField && this.machines.length > 0 && (nodeIdField.value === undefined || nodeIdField.value === null)) {
          nodeIdField.value = this.machines[0].nodeId;
        }
      });
    }
  }

  ngAfterViewInit() {
    this.renderPreview();
  }

  ngOnDestroy() {
    this.destroyPreview();
  }

  onFieldChange() {
    this.renderPreview();
  }

  private getComponentType() {
    let componentType = this.widgetName;
    if (componentType.startsWith('calendar-')) componentType = 'calendar';
    return this.layoutRenderer.componentMap[componentType];
  }

  private getCurrentInputs(): Record<string, any> {
    return this.fields.length
      ? Object.fromEntries(
        this.fields
          .filter(f => f.type !== 'color' || this.colorOverrideEnabled)
          .map(f => [f.key, f.value])
      )
      : {};
  }

  private destroyPreview() {
    if (this.previewRef) {
      this.appRef.detachView(this.previewRef.hostView);
      this.previewRef.destroy();
      this.previewRef = undefined;
    }
  }

  private renderPreview() {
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

  labelFor(key: string): string {
    if (key === 'nodeId') return 'Machine';
    return key.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase());
  }

  addWidget(event: MouseEvent) {
    const meta = WIDGET_METADATA[this.widgetName];
    const inputs = this.fields.length
      ? Object.fromEntries(this.fields.map(f => [f.key, f.value]))
      : undefined;

    this.pendingWidgetService.enqueue({
      componentType: this.widgetName,
      inputs,
      defaultW: meta?.defaultW,
      defaultH: meta?.defaultH,
    });

    this.popupPosition = {x: event.clientX, y: event.clientY};
    this.popupVisible = true;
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

  addAnotherWidget() {
    this.popupVisible = false;
    this.router.navigate(['/add-widget']);
  }

  goToDashboard() {
    this.popupVisible = false;
    this.router.navigate(['/dashboard']);
  }

  get hasThresholds(): boolean {
    return this.fields.some(f => f.key === 'thresholdBad');
  }

  isThresholdField(key: string): boolean {
    return ['thresholdBad', 'thresholdGood'].includes(key);
  }

  get thresholdBad(): number {
    return this.getThreshold('thresholdBad', 80);
  }

  set thresholdBad(v: number) {
    this.setThreshold('thresholdBad', v);
  }

  get thresholdGood(): number {
    return this.getThreshold('thresholdGood', 100);
  }

  set thresholdGood(v: number) {
    this.setThreshold('thresholdGood', v);
  }

  private getThreshold(key: string, fallback: number): number {
    return (this.fields.find(f => f.key === key)?.value as number) ?? fallback;
  }

  private setThreshold(key: string, value: number): void {
    const field = this.fields.find(f => f.key === key);
    if (field) field.value = value;
  }

  onThresholdChange(changed: 'bad' | 'good') {
    this.applyThresholdConstraints(changed);
    this.onFieldChange();
  }

  onThresholdSlide(changed: 'bad' | 'good') {
    this.applyThresholdConstraints(changed);
  }

  private applyThresholdConstraints(changed: 'bad' | 'good') {
    if (changed === 'bad' && this.thresholdBad >= this.thresholdGood) {
      this.thresholdGood = this.thresholdBad + 1;
    } else if (changed === 'good' && this.thresholdGood <= this.thresholdBad) {
      this.thresholdBad = this.thresholdGood - 1;
    }
  }

  onColorToggle() {
    this.onFieldChange();
  }

  isColorField(key: string): boolean {
    return ['colorGood', 'colorOk', 'colorBad'].includes(key);
  }

  get hasColors(): boolean {
    return this.fields.some(f => f.type === 'color');
  }

  get colorFields(): InputField[] {
    return this.fields.filter(f => f.type === 'color');
  }

  get badSliderGradient(): string {
    const pct = this.thresholdBad;
    return `linear-gradient(to right, #EF5350 0%, #EF5350 ${pct}%, #FFFFFF ${pct}%, #FFFFFF 100%)`;
  }

  get goodSliderGradient(): string {
    const pct = this.thresholdGood;
    return `linear-gradient(to right, #FFFFFF 0%, #FFFFFF ${pct}%, #82C341 ${pct}%, #82C341 100%)`;
  }
}
