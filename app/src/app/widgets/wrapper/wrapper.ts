import { CommonModule } from '@angular/common';
import { Component, Input,EventEmitter, Output} from '@angular/core';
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
  @Input() fontSize: number = 14;             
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
  onFontSizeChange(size: number): void {
  this.fontSize = size;
  this.fontSizeChange.emit(size);
  }
}