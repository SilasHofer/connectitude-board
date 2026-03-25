import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { SettingsModalComponent } from '../../components/settings-modal/settings-modal';
import { WidgetSettingsModalService } from '../../services/widget-settings-modal';

@Component({
  selector: 'app-widget-wrapper',
  standalone: true,
  imports: [CommonModule, SettingsModalComponent],
  templateUrl: './wrapper.html',
  styleUrl: './wrapper.scss',
})
export class WrapperComponent {
  @Input() editMode = false;
  @Input() widgetType = '';
  @Input() widgetId = '';
  @Input() currentInputs: Record<string, any> = {};

  @Output() settingsChanged = new EventEmitter<Record<string, any>>();

  openWidgetId$;

  constructor(private modal: WidgetSettingsModalService) {
    this.openWidgetId$ = this.modal.openWidgetId$;
  }

  openConfig(event?: MouseEvent): void {
    event?.stopPropagation();
    if (!this.editMode) return;
    if (!this.widgetId) return;
    this.modal.open(this.widgetId);
  }

  closeConfig(): void {
    this.modal.close();
  }

  onSettingsChanged(inputs: Record<string, any>): void {
    this.settingsChanged.emit(inputs);
  }
}
