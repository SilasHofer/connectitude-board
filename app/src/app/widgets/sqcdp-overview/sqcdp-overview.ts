import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CalendarComponent } from '../calendar/calendar';
import { GreenCross } from '../green-cross/greencross';

@Component({
  selector: 'app-sqcdp-overview',
  standalone: true,
  imports: [CommonModule, CalendarComponent, GreenCross],
  templateUrl: './sqcdp-overview.html',
  styleUrl: './sqcdp-overview.scss',
  styles: [`:host {
    display: block;
    width: 100%;
    height: 100%;
  }`]
})
export class SqcdpOverviewComponent {
  @Input() widgetId: string = 'sqcdp';
  @Input() boardId: string = 'default';
}
