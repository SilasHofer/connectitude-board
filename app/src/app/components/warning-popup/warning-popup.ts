import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-warning-popup',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './warning-popup.html',
  styleUrl: './warning-popup.scss',
})
export class WarningPopup {
  @Input() visible = false;
  @Input() title = 'Warning';
  @Input() message = 'Are you sure?';
  @Input() confirmLabel = 'Confirm';
  @Input() cancelLabel = 'Cancel';

  @Output() confirmed = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();
}
