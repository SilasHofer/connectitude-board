import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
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
}