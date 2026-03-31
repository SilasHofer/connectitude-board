import { CommonModule } from '@angular/common';
import { Component, Input, OnInit } from '@angular/core';
import { Observable } from 'rxjs';
import { CommentBoard, CommentBoardComponent } from '../../components/comment-board/comment-board';
import { CostService } from '../../services/cost.service';
import { DeliveryService } from '../../services/delivery.service';
import { QualityService } from '../../services/quality.service';
import { SqcdpCommentsService } from '../../services/sqcdp-comments.service';

@Component({
  selector: 'app-calendar',
  standalone: true,
  imports: [CommonModule, CommentBoardComponent],
  templateUrl: './calendar.html',
  styleUrl: './calendar.scss',
  styles: [`:host { display: block; width: 100%; height: 100%; }`]
})

export class CalendarComponent implements  OnInit {
  @Input() type: string = "Default Calendar";
  @Input() commentToggle: boolean = true;
  @Input() nodeId!: number;
  @Input() widgetId!: number;
  @Input() fetchData!: (year: number, month: number) => Observable<Record<string, number>>;
  @Input() thresholdBad: number = 80;
  @Input() thresholdGood: number = 100;

  @Input() colorGood: string = '#82C341';
  @Input() colorOk:   string = '#FFEE00';
  @Input() colorBad:  string = '#EF5350';

  @Input() useApi: boolean = false;

  productionData: Record<string, number> = {};

  isLoading = false;
  loadedMonths = new Set<string>();

  today: Date = new Date();
  currentMonth: number = this.today.getMonth();
  currentYear: number = this.today.getFullYear();

  selected: Set<string> = new Set();
  popupVisible = false;
  popupPosition = { x: 0, y: 0 };
  private STORAGE_KEY = 'calendarProductionData';

  typeFirstLetter = this.type[0]

  months: string[] = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  weekdays: string[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  commentBoard: CommentBoard = {
    id: 'calendar-comments-board',
    name: 'Comments',
    columns: [
      {
        id: 'calendar-comments-column',
        name: 'Comments',
        order: 0,
        tasks: []
      }
    ]
  };

  constructor(
    private qualityService: QualityService,
    private costService: CostService,
    private deliveryService: DeliveryService,
    private commentsService: SqcdpCommentsService
  ) {}

  ngOnInit() {
    this.fetchData = this.resolveFetchData();
    this.loadComments();
    this.loadMonth(this.currentYear, this.currentMonth + 1);

    if (!this.useApi) {
      const savedData = localStorage.getItem(this.STORAGE_KEY);
      if (savedData) {
        try {
          this.productionData = { ...this.productionData, ...JSON.parse(savedData) };
        } catch (e) {
          console.error('Failed to parse manual calendar data', e);
        }
      }
    }
  }

  private resolveFetchData(): (year: number, month: number) => Observable<Record<string, number>> {
    switch (this.type) {
      case 'Quality':
        return (y, m) => this.qualityService.getMonthData(y, m, this.nodeId, this.useApi);
      case 'Cost':
        // Cost backend does not support nodeId, keep as is
        return (y, m) => this.costService.getMonthData(y, m, this.useApi);
      case 'Delivery':
        return (y, m) => this.deliveryService.getMonthData(y, m, this.nodeId, this.useApi);
      case 'People':
        // If People should use nodeId, update here; for now, keep as cost
        return (y, m) => this.costService.getMonthData(y, m, this.useApi);
      default:
        return (y, m) => this.qualityService.getMonthData(y, m, this.nodeId, this.useApi);
    }
  }

  loadMonth(year: number, month: number) {
    const monthKey = `${year}-${month}`;
    if (this.loadedMonths.has(monthKey)) {
      console.log(`${this.type}: data for ${monthKey} already loaded`);
      return;
    }

    this.isLoading = true;
    console.log(`${this.type}: loading data for ${monthKey}`);

    this.fetchData(year, month).subscribe({
      next: (response) => {
        this.productionData = { ...this.productionData, ...response };
        this.loadedMonths.add(monthKey);
        this.isLoading = false;
        console.log(`${this.type}: data loaded for ${monthKey}`, this.productionData);
      },
      error: (error) => {
        console.error(`${this.type}: error loading data for ${monthKey}`, error);
        this.isLoading = false;
      }
    });
  }

  // This will get all the day numbers :)
  get daysInMonth(): number[] {
    const date = new Date(this.currentYear, this.currentMonth, 1);
    const days: number[] = []
    while (date.getMonth() === this.currentMonth) {
        days.push(date.getDate())
        date.setDate(date.getDate() + 1)
    }
    return days
  }

  // Here we have the first day of the month
  get firstDayOfWeek(): number {
    const jsDay = new Date(this.currentYear, this.currentMonth, 1).getDay();
    return jsDay === 0 ? 6 : jsDay - 1;
  }

  isToday(day: number): boolean {
    return(
      day == this.today.getDate() &&
      this.currentMonth === this.today.getMonth() &&
      this.currentYear === this.today.getFullYear()
    )
  }

  // This is where we can change the months

  nextMonth() {
    if (this.currentMonth === 11){
      this.currentMonth = 0;
      this.currentYear++
    } else {
      this.currentMonth++
    }
    this.loadMonth(this.currentYear, this.currentMonth + 1);
  }

  prevMonth() {
    if (this.currentMonth === 0) {
      this.currentMonth = 11;
      this.currentYear--;
    } else {
      this.currentMonth--;
    }
    this.loadMonth(this.currentYear, this.currentMonth + 1);
  }

  // get the current month
  get displayedDate(): string {
      return `${this.months[this.currentMonth]} ${this.currentYear}`;
  }

  // Do calculations for if the day is OK GOOD or BAD
  calculateDay(production: number | undefined): string {
    if (production === undefined) return 'no-data';
    if (production <= this.thresholdBad) return 'bad';
    if (production >= this.thresholdGood) return 'good';
    return 'ok';
  }

  // Get status for a day based on productionData
  getDayStatus(day: number): string {
    const key = this.getDateKey(day);
    return this.calculateDay(this.productionData[key]);
  }

  private loadComments(): void {
    this.commentsService.getComments(this.type).subscribe({
      next: (tasks) => {
        this.commentBoard.columns[0].tasks = tasks.map((t) => ({
          ...t,
          createdAt: t.createdAt ? new Date(t.createdAt) : new Date(),
        }));
      },
      error: () => {
        // no-op
      }
    });
  }

  onCommentBoardChange(event: { columns: { tasks: any[] }[] }): void {
    const tasks = event.columns[0]?.tasks ?? [];
    const sanitized = tasks.map((t) => ({
      ...t,
      createdAt: t.createdAt instanceof Date ? t.createdAt.toISOString() : t.createdAt,
    }));
    this.commentsService.saveComments(this.type, sanitized).subscribe({
      error: (err) => console.error('Failed to save comments', err),
    });
  }

  isSelectedDay(day: number): boolean {
    return day === this.today.getDate() && this.currentMonth === this.today.getMonth() && this.currentYear === this.today.getFullYear();
  }

  onDayClick(day: number, event: MouseEvent) {
    if (this.useApi) return;

    const key = this.getDateKey(day);

    if (this.selected.has(key)) {
      this.selected.delete(key);
    } else {
      this.selected.add(key);
    }

    if (this.selected.size > 0) {
      this.popupPosition = { x: event.clientX, y: event.clientY };
      this.popupVisible = true;
    } else {
      this.popupVisible = false;
    }
  }

  isSelected(day: number): boolean {
    return this.selected.has(this.getDateKey(day));
  }

  cancelSelection() {
    this.selected.clear();
    this.popupVisible = false;
  }

  applyStatus(status: 'good' | 'ok' | 'bad') {
    const valueMap = {
      good: this.thresholdGood,
      ok: (this.thresholdGood + this.thresholdBad) / 2,
      bad: this.thresholdBad
    };

    this.selected.forEach((key) => {
      this.productionData[key] = valueMap[status];
    });

    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.productionData));

    this.cancelSelection();
  }

  private getDateKey(day: number): string {
    const y = this.currentYear;
    const m = (this.currentMonth + 1).toString().padStart(2, '0');
    const d = day.toString().padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  get commentBoardProductionData(): Record<string, { value: number, comments: any[] }> {
    const result: Record<string, { value: number, comments: any[] }> = {};
    for (const key of Object.keys(this.productionData)) {
      result[key] = { value: this.productionData[key], comments: [] };
    }
    return result;
  }

}

export class Calendar {

}
