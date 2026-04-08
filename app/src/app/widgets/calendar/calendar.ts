import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges, OnDestroy, OnInit, SimpleChanges } from '@angular/core';
import { Observable } from 'rxjs';
import { CommentBoard, CommentBoardComponent, CommentTask } from '../../components/comment-board/comment-board';
import { CostService } from '../../services/cost.service';
import { DeliveryService } from '../../services/delivery.service';
import { QualityService } from '../../services/quality.service';
import { WidgetStateService } from '../../services/widget-state.service';
import { WidgetLiveUpdatesService } from '../../services/widget-live-updates.service';

@Component({
  selector: 'app-calendar',
  standalone: true,
  providers: [WidgetLiveUpdatesService],
  imports: [CommonModule, CommentBoardComponent],
  templateUrl: './calendar.html',
  styleUrl: './calendar.scss',
  styles: [`:host { display: block; width: 100%; height: 100%; }`]
})
export class CalendarComponent implements OnInit, OnChanges, OnDestroy {

  private static readonly EMPTY_VALUE = '' as const;

  @Input() type: string = "Default Calendar";
  @Input() commentToggle: boolean = true;
  @Input() aiComment: string = '';
  @Input() nodeId!: number;
  @Input() widgetId!: string;
  @Input() boardId!: string;
  @Input() fetchData!: (year: number, month: number) => Observable<Record<string, number>>;
  @Input() thresholdBad: number = 80;
  @Input() thresholdGood: number = 100;
  @Input() useApi: boolean = false;

  @Input() colorOverrideEnabled: boolean = false;
  @Input() colorGood: string = '#82C341';
  @Input() colorOk:   string = '#FFEE00';
  @Input() colorBad:  string = '#EF5350';

  productionData: Record<string, { value: number | ''; comments: CommentTask[] }> = {};

  get commentBoardProductionData(): Record<string, { value: number | ''; comments: any[] }> {
    const result: Record<string, { value: number | ''; comments: any[] }> = {};
    for (const key of Object.keys(this.productionData)) {
      result[key] = {
        value: this.productionData[key]?.value ?? CalendarComponent.EMPTY_VALUE,
        comments: this.productionData[key]?.comments ?? [],
      };
    }
    return result;
  }
  isLoading = false;
  loadedMonths = new Set<string>();

  today: Date = new Date();
  currentMonth: number = this.today.getMonth();
  currentYear: number = this.today.getFullYear();

  selected: Set<string> = new Set();
  popupVisible = false;
  popupPosition = { x: 0, y: 0 };
  private STORAGE_KEY = 'calenderData';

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
    private widgetState: WidgetStateService,
    private liveUpdates: WidgetLiveUpdatesService
  ) {}

  ngOnInit() {
    this.fetchData = this.resolveFetchData();
    this.loadFromLocalStorage();
    this.syncCommentBoardFromProductionData();
    this.loadMonth(this.currentYear, this.currentMonth + 1);
    this.loadFromApi();
    this.connectRealtime();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['widgetId']) {
      this.loadFromLocalStorage();
      this.syncCommentBoardFromProductionData();
    }
  }

  ngOnDestroy(): void {
    this.liveUpdates.disconnect().catch(() => {});
  }

  private connectRealtime(): void {
    if (!this.boardId || !this.widgetId) return;
    this.liveUpdates.connectForWidget({
      boardId: this.boardId,
      widgetId: this.widgetId,
      widgetType: 'calendar',
      onUpdate: (payload) => {
        const incoming = payload as Record<string, { value: number | ''; comments: CommentTask[] }>;
        if (!incoming) return;
        this.productionData = { ...this.productionData, ...incoming };
        this.syncCommentBoardFromProductionData();
      }
    }).catch(err => console.warn('[Calendar] Realtime connection failed', err));
  }

  private loadFromApi(): void {
    if (!this.boardId || !this.widgetId) return;
    this.widgetState.get<Record<string, { value: number | ''; comments: CommentTask[] }>>('calendar', this.boardId, this.widgetId).subscribe({
      next: (saved) => {
        if (!saved) return;
        // Merge DB data on top — DB manual overrides take precedence
        const dbData = saved;
        this.productionData = { ...this.productionData, ...dbData };
        this.syncCommentBoardFromProductionData();
        this.saveToLocalStorage();
      },
      error: () => {} // silently fall back to localStorage
    });
  }

  private saveToApi(): void {
    if (!this.boardId || !this.widgetId) return;
    this.widgetState.save('calendar', this.boardId, this.widgetId, this.productionData).subscribe({
      error: (err) => console.error('[Calendar] Failed to save state', err)
    });
  }

  private get widgetStorageId(): string {
    return String(this.widgetId ?? '').trim();
  }

  private loadFromLocalStorage(): void {
    const widgetStorageId = this.widgetStorageId;
    if (!widgetStorageId) {
      return;
    }

    const raw = localStorage.getItem(this.STORAGE_KEY);
    if (!raw) {
      return;
    }

    try {
      const parsed = JSON.parse(raw);
      const widgetData = parsed?.[widgetStorageId] ?? {};
      this.productionData = {
        ...this.productionData,
        ...this.normalizeProductionData(widgetData)
      };
    } catch (e) {
      console.error('Failed to parse calendar local storage data', e);
    }
  }

  private normalizeProductionData(rawData: Record<string, any>): Record<string, { value: number | ''; comments: CommentTask[] }> {
    const normalized: Record<string, { value: number | ''; comments: CommentTask[] }> = {};

    for (const [dayKey, entry] of Object.entries(rawData || {})) {
      if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
        const rawValue = (entry as any).value;
        const value = this.normalizeValue(rawValue);
        normalized[dayKey] = {
          value,
          comments: Array.isArray((entry as any).comments) ? (entry as any).comments : [],
        };
      } else {
        const value = this.normalizeValue(entry);
        normalized[dayKey] = {
          value,
          comments: [],
        };
      }
    }

    return normalized;
  }

  private saveToLocalStorage(): void {
    const widgetStorageId = this.widgetStorageId;
    if (!widgetStorageId) {
      return;
    }

    let allData: Record<string, any> = {};
    const raw = localStorage.getItem(this.STORAGE_KEY);
    if (raw) {
      try {
        allData = JSON.parse(raw);
      } catch {
        allData = {};
      }
    }

    const nextWidgetData: Record<string, { value: number | ''; comments: CommentTask[] }> = {};

    for (const [dateKey, entry] of Object.entries(this.productionData)) {
      nextWidgetData[dateKey] = {
        value: entry.value,
        comments: entry.comments,
      };
    }

    allData[widgetStorageId] = nextWidgetData;
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(allData));
  }

  private resolveFetchData(): (year: number, month: number) => Observable<Record<string, number>> {
    switch (this.type) {
      case 'Quality':
        return (y, m) => this.qualityService.getMonthData(y, m, this.nodeId, this.useApi);
      case 'Cost':
        return (y, m) => this.costService.getMonthData(y, m,this.nodeId, this.useApi);
      case 'Delivery':
        return (y, m) => this.deliveryService.getMonthData(y, m, this.nodeId, this.useApi);
      case 'People':
        return (y, m) => this.costService.getMonthData(y, m,this.nodeId, this.useApi);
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
        const nextProductionData: Record<string, { value: number | ''; comments: CommentTask[] }> = { ...this.productionData };

        for (const [dateKey, value] of Object.entries(response)) {
          // Only fill in from API if there's no manual override in productionData
          if (!nextProductionData[dateKey] || nextProductionData[dateKey].value === CalendarComponent.EMPTY_VALUE) {
            const existingComments = nextProductionData[dateKey]?.comments ?? [];
            const nextValue = Number(value);
            nextProductionData[dateKey] = {
              value: Number.isFinite(nextValue) ? nextValue : 0,
              comments: existingComments,
            };
          }
        }

        this.productionData = nextProductionData;
        this.saveToLocalStorage();
        this.loadedMonths.add(monthKey);
        this.isLoading = false;
        this.syncCommentBoardFromProductionData();
        console.log(`${this.type}: data loaded for ${monthKey}`, this.productionData);
      },
      error: (error) => {
        console.error(`${this.type}: error loading data for ${monthKey}`, error);
        this.isLoading = false;
      }
    });
  }

  get daysInMonth(): number[] {
    const date = new Date(this.currentYear, this.currentMonth, 1);
    const days: number[] = [];
    while (date.getMonth() === this.currentMonth) {
      days.push(date.getDate());
      date.setDate(date.getDate() + 1);
    }
    return days;
  }

  get firstDayOfWeek(): number {
    const jsDay = new Date(this.currentYear, this.currentMonth, 1).getDay();
    return jsDay === 0 ? 6 : jsDay - 1;
  }

  isToday(day: number): boolean {
    return (
      day === this.today.getDate() &&
      this.currentMonth === this.today.getMonth() &&
      this.currentYear === this.today.getFullYear()
    );
  }

  nextMonth() {
    if (this.currentMonth === 11) {
      this.currentMonth = 0;
      this.currentYear++;
    } else {
      this.currentMonth++;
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

  get displayedDate(): string {
    return `${this.months[this.currentMonth]} ${this.currentYear}`;
  }

  calculateDay(production: number | '' | undefined): string {
    if (production === undefined || production === '') return 'no-data';
    if (production <= this.thresholdBad) return 'bad';
    if (production >= this.thresholdGood) return 'good';
    return 'ok';
  }

  getDayStatus(day: number): string {
    const key = this.getDateKey(day);
    return this.calculateDay(this.productionData[key]?.value);
  }

  onCommentBoardChange(event: { columns: { tasks: CommentTask[] }[] }): void {
    const tasks = event.columns[0]?.tasks ?? [];
    this.commentBoard.columns[0].tasks = tasks;
    this.syncProductionDataComments(tasks);
    this.saveToLocalStorage();
    this.saveToApi();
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
      this.productionData[key] = {
        value: valueMap[status],
        comments: this.productionData[key]?.comments ?? [],
      };
    });

    this.saveToLocalStorage();
    this.saveToApi();
    this.cancelSelection();
  }

  private getDateKey(day: number): string {
    const y = this.currentYear;
    const m = (this.currentMonth + 1).toString().padStart(2, '0');
    const d = day.toString().padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  get effectiveColorGood() {
    return this.colorOverrideEnabled ? this.colorGood : '#82C341';
  }

  get effectiveColorOk() {
    return this.colorOverrideEnabled ? this.colorOk : '#FFEE00';
  }

  get effectiveColorBad() {
    return this.colorOverrideEnabled ? this.colorBad : '#EF5350';
  }

  getTextColor(bgHex: string): string {
    const hex = bgHex.replace('#', '');
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);

    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.5 ? '#000000' : '#ffffff';
  }

  private appendAiCommentIfNeeded(): void {
    const text = this.aiComment?.trim();
    if (!text) return;

    const dayKey = this.getDateKey(this.today.getDate());
    const column = this.commentBoard.columns[0];

    const exists = column.tasks.some(task =>
      task.dayKey === dayKey &&
      task.title.trim().toLowerCase() === text.toLowerCase()
    );

    if (exists) return;

    const newTask = {
      id: `ai-comment-${Date.now()}`,
      title: text,
      description: '',
      dayKey,
      order: column.tasks.length,
      createdAt: new Date(),
    };

    column.tasks.push(newTask);
    this.onCommentBoardChange(this.commentBoard);
  }

  private syncProductionDataComments(tasks: CommentTask[]): void {
    const nextData: Record<string, { value: number | ''; comments: CommentTask[] }> = {};

    for (const [dayKey, entry] of Object.entries(this.productionData)) {
      nextData[dayKey] = {
        value: entry.value,
        comments: [],
      };
    }

    for (const task of tasks) {
      if (!task?.dayKey) {
        continue;
      }

      if (!nextData[task.dayKey]) {
        nextData[task.dayKey] = { value: CalendarComponent.EMPTY_VALUE, comments: [] };
      }

      nextData[task.dayKey].comments.push({
        ...task,
        createdAt: task.createdAt instanceof Date ? task.createdAt : new Date(task.createdAt),
      });
    }

    this.productionData = nextData;
    this.syncCommentBoardFromProductionData();
  }

  private syncCommentBoardFromProductionData(): void {
    const tasks = Object.values(this.productionData).flatMap(entry => entry.comments || []);
    this.commentBoard.columns[0].tasks = tasks;
  }

  private normalizeValue(rawValue: unknown): number | '' {
    if (rawValue === '' || rawValue === null || rawValue === undefined) {
      return CalendarComponent.EMPTY_VALUE;
    }

    const numeric = Number(rawValue);
    return Number.isFinite(numeric) ? numeric : CalendarComponent.EMPTY_VALUE;
  }
}

export class Calendar {}
