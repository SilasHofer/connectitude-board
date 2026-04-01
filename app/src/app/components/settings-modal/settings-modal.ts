import { CommonModule } from '@angular/common';
import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { OverlayModule, ConnectedPosition } from '@angular/cdk/overlay';
import { FormsModule } from '@angular/forms';  // 👈 add this


@Component({
  selector: 'app-settings-modal',
  standalone: true,
  imports: [CommonModule, OverlayModule, FormsModule],
  templateUrl: './settings-modal.html',
  styleUrl: './settings-modal.scss',
})
export class SettingsModalComponent {
  @Input() open = false;
  @Input() widgetType = '';
  @Input() fontSize: number = 14;          
  @Output() fontSizeChange = new EventEmitter<number>();   

  @Output() closed = new EventEmitter<void>();

  positions: ConnectedPosition[] = [
    {
      originX: 'center',
      originY: 'center',
      overlayX: 'center',
      overlayY: 'center',
    },
  ];
  onFontSizeChange(): void {
    this.fontSizeChange.emit(this.fontSize);  // 👈 add this
  }
  close(): void {
    this.closed.emit();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open) this.close();
  }
}