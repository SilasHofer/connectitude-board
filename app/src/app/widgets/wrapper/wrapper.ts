import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { SettingsModalComponent } from '../../components/settings-modal/settings-modal';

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

  configOpen = false;

  openConfig(event?: MouseEvent): void {
    event?.stopPropagation();
    if (!this.editMode) return;
    this.configOpen = true;
  }

  closeConfig(): void {
    this.configOpen = false;
  }
}