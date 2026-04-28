import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CalendarComponent } from '../calendar/calendar';
import { GreenCross } from '../green-cross/greencross';

@Component({
  selector: 'app-sqcdp-overview',
  standalone: true,
  imports: [CommonModule, CalendarComponent, GreenCross],
  templateUrl: './sqcdp-overview.html',
  styleUrl: './sqcdp-overview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`:host {
    display: block;
    width: 100%;
    height: 100%;
  }`]
})
export class SqcdpOverviewComponent {
  @Input() widgetId: string = 'sqcdp';
  @Input() boardId: string = 'default';

  @Input() nodeId = 0;
  @Input() thresholdBad = 80;
  @Input() thresholdGood = 100;
  @Input() useApi = true;

  @Input() colorOverrideEnabled = false;
  @Input() colorGood = '#82C341';
  @Input() colorOk = '#FFEE00';
  @Input() colorBad = '#EF5350';

  @Input() commentToggle = true;
}
