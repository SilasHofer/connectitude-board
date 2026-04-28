import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { SettingsModalComponent } from '../../components/settings-modal/settings-modal';
import { WidgetSettingsModalService } from '../../services/widget-settings-modal';

@Component({
  selector: 'app-widget-wrapper',
  standalone: true,
  imports: [CommonModule, SettingsModalComponent],
  templateUrl: './wrapper.html',
  styleUrl: './wrapper.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WrapperComponent {
  @Input() editMode = false;
  @Input() widgetType = '';
  @Input() widgetId = '';
  @Input() currentInputs: Record<string, any> = {};
  @Input() fontSize: number = 14;

  @Output() settingsChanged = new EventEmitter<Record<string, any>>();
  @Output() fontSizeChange = new EventEmitter<number>();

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

  onFontSizeChange(size: number): void {
    this.fontSize = size;
    this.fontSizeChange.emit(size);
  }
}
