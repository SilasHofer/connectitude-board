import { Component, Input, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { BaseWidget } from 'gridstack/dist/angular';
import { Subscription } from 'rxjs';
import { LayoutActionsService } from '../../services/layout-actions.service';

@Component({
  selector: 'app-label-text-input',
  standalone: true,
  imports: [CommonModule, FormsModule, InputTextModule],
  templateUrl: './label-text-input.html',
  styleUrl: './label-text-input.scss'
})
export class LabelTextInput extends BaseWidget implements OnDestroy {
  @Input() label: string = 'Label';
  @Input() value: string = '';
  @Input() fontSize: number = 14;
  @Input() widgetId: string = '';
  @Input() boardId: string = '';

  isProduction = false;
  private lockSub?: Subscription;

  constructor(private actions: LayoutActionsService) {
    super();
    this.isProduction = this.actions.isLocked;
    this.lockSub = this.actions.lock$.subscribe(() => {
      this.isProduction = this.actions.isLocked;
    });
  }

  ngOnDestroy() {
    this.lockSub?.unsubscribe();
  }

}
