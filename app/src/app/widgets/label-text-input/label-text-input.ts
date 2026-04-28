import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input, OnDestroy } from '@angular/core';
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
  styleUrl: './label-text-input.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LabelTextInput extends BaseWidget implements OnDestroy {
  @Input() label: string = 'Label';
  @Input() value: string = '';
  @Input() fontSize: number = 14;

  isProduction = false;
  private lockSub?: Subscription;

  constructor(private actions: LayoutActionsService, private cdr: ChangeDetectorRef) {
    super();
    this.isProduction = this.actions.isLocked;
    this.lockSub = this.actions.lock$.subscribe(() => {
      this.isProduction = this.actions.isLocked;
      this.cdr.markForCheck();
    });
  }

  ngOnDestroy() {
    this.lockSub?.unsubscribe();
  }

}
