import { Component, EventEmitter, inject, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { CheckboxModule } from 'primeng/checkbox';
import { InputField, stepMap, WIDGET_METADATA } from '../../widget-settings/widget-settings';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-widget-fields',
  standalone: true,
  imports: [CommonModule, FormsModule, CheckboxModule],
  templateUrl: './widget-fields.html',
  styleUrl: './widget-fields.scss',
})
export class WidgetFieldsComponent implements OnChanges {
  private api = inject(ApiService);

  @Input() widgetType = '';
  @Input() currentInputs: Record<string, any> = {};
  @Output() fieldChange = new EventEmitter<void>();

  fields: InputField[] = [];
  machines: any[] = [];
  colorOverrideEnabled = false;

  ngOnChanges(changes: SimpleChanges) {
    if (changes['widgetType'] && this.widgetType) {
      this.buildFields();
    }
    if (changes['fields'] && this.fields.some(f => f.key === 'nodeId')) {
      this.loadMachines();
    }
  }

  private buildFields() {
    const meta = WIDGET_METADATA[this.widgetType];
    const defaults = meta?.inputs ?? {};

    this.fields = Object.entries(defaults).map(([key, val]) => {
      let fieldValue: string | number | boolean;
      let editable = true;

      if (typeof val === 'object' && val !== null && 'value' in val) {
        fieldValue = val.value;
        if ('editable' in val) editable = val.editable!;
      } else {
        fieldValue = val as string | number | boolean;
      }

      if (key in this.currentInputs) {
        fieldValue = this.currentInputs[key];
      }

      return {
        key,
        type: typeof fieldValue === 'boolean' ? 'boolean'
          : typeof fieldValue === 'number' ? 'number'
            : /^#[0-9a-fA-F]{3,6}$/.test(String(fieldValue)) ? 'color'
              : 'text',
        value: fieldValue,
        editable,
        step: stepMap[key] ?? 1,
      };
    });

    if (this.fields.some(f => f.key === 'nodeId')) {
      this.loadMachines();
    }

    this.colorOverrideEnabled = this.currentInputs['colorOverrideEnabled'] ?? false;
  }

  private loadMachines() {
    this.api.getMachines().subscribe(machines => {
      this.machines = Array.isArray(machines) ? machines : [];
      const nodeIdField = this.fields.find(f => f.key === 'nodeId');
      if (nodeIdField && this.machines.length > 0 && (nodeIdField.value === undefined || nodeIdField.value === null)) {
        nodeIdField.value = this.machines[0].nodeId;
      }
    });
  }

  get hasSettings(): boolean {
    return this.fields.length > 0;
  }

  get hasColors(): boolean {
    return this.fields.some(f => f.type === 'color');
  }

  get colorFields(): InputField[] {
    return this.fields.filter(f => f.type === 'color');
  }

  get hasThresholds(): boolean {
    return this.fields.some(f => f.key === 'thresholdBad');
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

  get badSliderGradient(): string {
    const pct = this.thresholdBad;
    return `linear-gradient(to right, #EF5350 0%, #EF5350 ${ pct }%, #FFFFFF ${ pct }%, #FFFFFF 100%)`;
  }

  get goodSliderGradient(): string {
    const pct = this.thresholdGood;
    return `linear-gradient(to right, #FFFFFF 0%, #FFFFFF ${ pct }%, #82C341 ${ pct }%, #82C341 100%)`;
  }

  labelFor(key: string): string {
    if (key === 'nodeId') return 'Machine';
    return key.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase());
  }

  isThresholdField(key: string): boolean {
    return ['thresholdBad', 'thresholdGood'].includes(key);
  }

  isColorField(key: string): boolean {
    return ['colorGood', 'colorOk', 'colorBad'].includes(key);
  }

  onFieldChange(): void {
    this.fieldChange.emit();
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

  onColorToggle(): void {
    this.fieldChange.emit();
  }

  private getThreshold(key: string, fallback: number): number {
    return (this.fields.find(f => f.key === key)?.value as number) ?? fallback;
  }

  private setThreshold(key: string, value: number): void {
    const field = this.fields.find(f => f.key === key);
    if (field) field.value = value;
  }
}
