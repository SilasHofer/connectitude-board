import { CommonModule } from '@angular/common';
import { Component, EventEmitter, HostListener, Input, Output, ViewChild } from '@angular/core';
import { OverlayModule, ConnectedPosition } from '@angular/cdk/overlay';
import { ReactiveFormsModule } from '@angular/forms';
import { WidgetFieldsComponent } from '../widget-fields/widget-fields';
import { WIDGET_DATA } from '../../widgets/widget-data';

@Component({
  selector: 'app-settings-modal',
  standalone: true,
  imports: [CommonModule, OverlayModule, ReactiveFormsModule, WidgetFieldsComponent],
  templateUrl: './settings-modal.html',
  styleUrl: './settings-modal.scss',
})
export class SettingsModalComponent {
  @Input() open = false;
  @Input() widgetType = '';
  @Input() currentInputs: Record<string, any> = {};
  @Input() fontSize: number = 14;
  @Output() fontSizeChange = new EventEmitter<number>();

  @Output() closed = new EventEmitter<void>();
  @Output() settingsChanged = new EventEmitter<Record<string, any>>();

  @ViewChild(WidgetFieldsComponent) widgetFields!: WidgetFieldsComponent;

  get widgetName(): string {
    return WIDGET_DATA.find(w => w.slug === this.widgetType)?.name ?? this.widgetType;
  }

  positions: ConnectedPosition[] = [
    {
      originX: 'center',
      originY: 'center',
      overlayX: 'center',
      overlayY: 'center',
    },
  ];

  onFontSizeChange(): void {
    this.fontSizeChange.emit(this.fontSize);
  }

  close(): void {
    this.closed.emit();
  }

  applySettings(): void {
    const fields = this.widgetFields?.fields ?? [];
    const colorOverrideEnabled = this.widgetFields?.colorOverrideEnabled ?? false;
    const changed: Record<string, any> = {};

    for (const field of fields) {
      const current = this.currentInputs[field.key];
      if (field.value !== current) {
        changed[field.key] = field.value;
      }
    }

    if (colorOverrideEnabled !== this.currentInputs['colorOverrideEnabled']) {
      changed['colorOverrideEnabled'] = colorOverrideEnabled;
    }

    if (Object.keys(changed).length > 0) {
      this.settingsChanged.emit({ ...this.currentInputs, ...changed });
    }

    this.closed.emit();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open) this.close();
  }
}
