import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Input, OnChanges, OnDestroy, OnInit, SimpleChanges } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fromEvent, Observable } from 'rxjs';
import { CommentBoard, CommentBoardComponent, CommentTask } from '../../components/comment-board/comment-board';
import { CostService } from '../../services/cost.service';
import { DeliveryService } from '../../services/delivery.service';
import { QualityService } from '../../services/quality.service';
import { WidgetLiveUpdatesService } from '../../services/widget-live-updates.service';
import { WidgetStateService } from '../../services/widget-state.service';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'app-calendar',
  standalone: true,
  providers: [WidgetLiveUpdatesService],
  imports: [CommonModule, CommentBoardComponent, ReactiveFormsModule, FormsModule],
  templateUrl: './calendar.html',
  styleUrl: './calendar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`:host {
    display: block;
    width: 100%;
    height: 100%;
  }`]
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
  @Input() colorOk: string = '#FFEE00';
  @Input() colorBad: string = '#EF5350';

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
  popupComment = '';
  popupDay: string | null = null;

  commentPopupVisible = false;
  commentPopupPosition = { x: 0, y: 0 };
  commentPopupItems: CommentTask[] = [];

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

  // Precomputed display cache — rebuilt whenever productionData, month/year, or colors change
  daysInMonth: number[] = [];
  firstDayOfWeek: number = 0;
  dayStatusMap: Record<number, string> = {};
  commentCountMap: Record<number, number> = {};
  textColorGood: string = '#000000';
  textColorOk: string = '#000000';
  textColorBad: string = '#ffffff';

  constructor(
    private qualityService: QualityService,
    private costService: CostService,
    private deliveryService: DeliveryService,
    private widgetState: WidgetStateService,
    private liveUpdates: WidgetLiveUpdatesService,
    private cdr: ChangeDetectorRef,
    private destroyRef: DestroyRef
  ) {}

  ngOnInit() {
    this.fetchData = this.resolveFetchData();
    this.rebuildCalendarCache();
    this.syncCommentBoardFromProductionData();
    this.loadMonth(this.currentYear, this.currentMonth + 1);
    this.loadFromApi();
    this.connectRealtime();

    fromEvent(document, 'click')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.commentPopupVisible) {
          this.commentPopupVisible = false;
          this.cdr.markForCheck();
        }
      });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['widgetId']) {
      this.syncCommentBoardFromProductionData();
    }

    if (changes['colorOverrideEnabled'] || changes['colorGood'] || changes['colorOk'] || changes['colorBad']) {
      this.rebuildCalendarCache();
    }

    if (changes['useApi'] && !changes['useApi'].firstChange) {
      // Clear ALL loaded months when mode changes so they all reload with new data
      this.loadedMonths.clear();

      // Immediately clear current month values (but keep comments) for instant UI update
      const daysInMonth = new Date(this.currentYear, this.currentMonth + 1, 0).getDate();
      for (let day = 1; day <= daysInMonth; day++) {
        const dateKey = `${this.currentYear}-${String(this.currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const existingComments = this.productionData[dateKey]?.comments ?? [];
        this.productionData[dateKey] = {
          value: CalendarComponent.EMPTY_VALUE,
          comments: existingComments,
        };
      }
      this.syncCommentBoardFromProductionData();
      this.rebuildCalendarCache();

      // Update data source and reload
      this.fetchData = this.resolveFetchData();
      this.loadMonth(this.currentYear, this.currentMonth + 1);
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
        // Check if payload contains settings updates
        if (payload && typeof payload === 'object' && 'settings' in payload) {
          const settings = payload.settings as Partial<{ useApi: boolean; thresholdBad: number; thresholdGood: number }>;
          this.applySettingsChanges(settings);
        } else {
          // Handle data updates
          const incoming = payload as Record<string, { value: number | ''; comments: CommentTask[] }>;
          if (!incoming) return;
          this.productionData = { ...this.productionData, ...incoming };
          this.syncCommentBoardFromProductionData();
          this.rebuildCalendarCache();
        }
        this.cdr.markForCheck();
      }
    }).catch(err => console.warn('[Calendar] Realtime connection failed', err));
  }

  private applySettingsChanges(settings: Partial<{ useApi: boolean; thresholdBad: number; thresholdGood: number }>): void {
    let settingsChanged = false;

    if (settings.useApi !== undefined && settings.useApi !== this.useApi) {
      this.useApi = settings.useApi;
      settingsChanged = true;
    }

    if (settings.thresholdBad !== undefined && settings.thresholdBad !== this.thresholdBad) {
      this.thresholdBad = settings.thresholdBad;
      settingsChanged = true;
    }

    if (settings.thresholdGood !== undefined && settings.thresholdGood !== this.thresholdGood) {
      this.thresholdGood = settings.thresholdGood;
      settingsChanged = true;
    }

    if (settingsChanged) {
      // Trigger the same actions as ngOnChanges
      this.loadedMonths.clear();
      const daysInMonth = new Date(this.currentYear, this.currentMonth + 1, 0).getDate();
      for (let day = 1; day <= daysInMonth; day++) {
        const dateKey = `${this.currentYear}-${String(this.currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const existingComments = this.productionData[dateKey]?.comments ?? [];
        this.productionData[dateKey] = {
          value: CalendarComponent.EMPTY_VALUE,
          comments: existingComments,
        };
      }
      this.syncCommentBoardFromProductionData();
      this.rebuildCalendarCache();
      this.fetchData = this.resolveFetchData();
      this.loadMonth(this.currentYear, this.currentMonth + 1);
    }
  }

  private loadFromApi(): void {
    if (!this.boardId || !this.widgetId) return;
    this.widgetState.get<Record<string, { value: number | ''; comments: CommentTask[] }>>('calendar', this.boardId, this.widgetId).subscribe({
      next: (saved) => {
        if (!saved) return;
        this.productionData = { ...this.productionData, ...saved };
        this.syncCommentBoardFromProductionData();
        this.rebuildCalendarCache();
        this.cdr.markForCheck();
      },
      error: () => {}
    });
  }

  private saveToApi(): void {
    if (!this.boardId || !this.widgetId) return;
    this.widgetState.save('calendar', this.boardId, this.widgetId, this.productionData).subscribe({
      error: (err) => console.error('[Calendar] Failed to save state', err)
    });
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
    const monthKey = `${ year }-${ month }`;
    if (this.loadedMonths.has(monthKey)) {
      console.log(`${ this.type }: data for ${ monthKey } already loaded`);
      return;
    }

    this.isLoading = true;
    console.log(`${ this.type }: loading data for ${ monthKey }`);

    this.fetchData(year, month).subscribe({
      next: (response) => {
        const nextProductionData: Record<string, { value: number | ''; comments: CommentTask[] }> = { ...this.productionData };

        // Always clear all values for this month (but keep comments) when mode changes
        const daysInMonth = new Date(year, month, 0).getDate();
        for (let day = 1; day <= daysInMonth; day++) {
          const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const existingComments = nextProductionData[dateKey]?.comments ?? [];
          nextProductionData[dateKey] = {
            value: CalendarComponent.EMPTY_VALUE,
            comments: existingComments,
          };
        }

        // Only fill with API data if in API mode
        if (this.useApi) {
          for (const [dateKey, value] of Object.entries(response)) {
            const existingComments = nextProductionData[dateKey]?.comments ?? [];
            const nextValue = Number(value);

            nextProductionData[dateKey] = {
              value: Number.isFinite(nextValue) ? nextValue : 0,
              comments: existingComments,
            };
          }
        }

        this.productionData = nextProductionData;
        this.loadedMonths.add(monthKey);
        this.isLoading = false;
        this.syncCommentBoardFromProductionData();
        this.rebuildCalendarCache();
        this.cdr.markForCheck();
        console.log(`${ this.type }: data loaded for ${ monthKey }`, this.productionData);
      },
      error: (error) => {
        console.error(`${ this.type }: error loading data for ${ monthKey }`, error);
        this.isLoading = false;
        this.cdr.markForCheck();
      }
    });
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
    this.rebuildCalendarCache();
    this.loadMonth(this.currentYear, this.currentMonth + 1);
  }

  prevMonth() {
    if (this.currentMonth === 0) {
      this.currentMonth = 11;
      this.currentYear--;
    } else {
      this.currentMonth--;
    }
    this.rebuildCalendarCache();
    this.loadMonth(this.currentYear, this.currentMonth + 1);
  }

  get displayedDate(): string {
    return `${ this.months[this.currentMonth] } ${ this.currentYear }`;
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
    this.saveToApi();
  }

  isSelectedDay(day: number): boolean {
    return day === this.today.getDate() && this.currentMonth === this.today.getMonth() && this.currentYear === this.today.getFullYear();
  }

  onDayClick(day: number, event: MouseEvent) {
    if (this.useApi) return;

    const key = this.getDateKey(day);
    this.popupDay = key;
    this.selected.clear();
    this.selected.add(key);
    this.popupPosition = { x: event.clientX, y: event.clientY };
    this.popupVisible = true;
    this.popupComment = '';
  }

  isSelected(day: number): boolean {
    return this.selected.has(this.getDateKey(day));
  }

  cancelSelection() {
    this.selected.clear();
    this.popupVisible = false;
    this.popupComment = '';
    this.popupDay = null;
  }

  applyStatus(status: 'good' | 'bad' | 'ok') {
    const valueMap = {
      good: this.thresholdGood,
      ok: (this.thresholdGood + this.thresholdBad) / 2,
      bad: this.thresholdBad
    };

    this.selected.forEach((key) => {
      if (!this.productionData[key]) {
        this.productionData[key] = { value: valueMap[status], comments: [] };
      } else {
        this.productionData[key].value = valueMap[status];
      }

      if (this.popupComment.trim()) {
        const comment: CommentTask = {
          id: `comment-${Date.now()}`,
          title: this.popupComment.trim(),
          description: '',
          dayKey: key,
          order: this.productionData[key].comments.length,
          createdAt: new Date(),
        };
        this.productionData[key].comments.push(comment);
      }
    });

    this.syncCommentBoardFromProductionData();
    this.rebuildCalendarCache();
    this.saveToApi();
    this.cancelSelection();
  }

  clearStatus() {
    this.selected.forEach((key) => {
      this.productionData[key] = {
        value: CalendarComponent.EMPTY_VALUE,
        comments: this.productionData[key]?.comments ?? [],
      };
    });

    this.rebuildCalendarCache();
    this.saveToApi();
    this.cancelSelection();
  }


  private getDateKey(day: number): string {
    const y = this.currentYear;
    const m = (this.currentMonth + 1).toString().padStart(2, '0');
    const d = day.toString().padStart(2, '0');
    return `${ y }-${ m }-${ d }`;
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

  trackByDay(_: number, day: number): number { return day; }

  private rebuildCalendarCache(): void {
    const date = new Date(this.currentYear, this.currentMonth, 1);
    const days: number[] = [];
    while (date.getMonth() === this.currentMonth) {
      days.push(date.getDate());
      date.setDate(date.getDate() + 1);
    }
    this.daysInMonth = days;

    const jsDay = new Date(this.currentYear, this.currentMonth, 1).getDay();
    this.firstDayOfWeek = jsDay === 0 ? 6 : jsDay - 1;

    const statusMap: Record<number, string> = {};
    const countMap: Record<number, number> = {};
    for (const day of days) {
      const key = this.getDateKey(day);
      const entry = this.productionData[key];
      statusMap[day] = this.calculateDay(entry?.value);
      countMap[day] = entry?.comments?.length ?? 0;
    }
    this.dayStatusMap = statusMap;
    this.commentCountMap = countMap;

    this.textColorGood = this.getTextColor(this.effectiveColorGood);
    this.textColorOk = this.getTextColor(this.effectiveColorOk);
    this.textColorBad = this.getTextColor(this.effectiveColorBad);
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
      id: `ai-comment-${ Date.now() }`,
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
    this.rebuildCalendarCache();
  }

  private syncCommentBoardFromProductionData(): void {
    const tasks = Object.values(this.productionData)
      .flatMap(entry => entry.comments || [])
      .sort((b, a) => a.dayKey.localeCompare(b.dayKey));
    this.commentBoard.columns[0].tasks = tasks;
  }

  private normalizeValue(rawValue: unknown): number | '' {
    if (rawValue === '' || rawValue === null || rawValue === undefined) {
      return CalendarComponent.EMPTY_VALUE;
    }

    const numeric = Number(rawValue);
    return Number.isFinite(numeric) ? numeric : CalendarComponent.EMPTY_VALUE;
  }

  getCommentCount(day: number): number {
    return this.productionData[this.getDateKey(day)]?.comments?.length ?? 0;
  }

  onCommentBadgeClick(day: number, event: MouseEvent) {
    event.stopPropagation();
    const key = this.getDateKey(day);
    this.commentPopupItems = this.productionData[key]?.comments ?? [];
    this.commentPopupPosition = { x: event.clientX, y: event.clientY };
    this.commentPopupVisible = true;
  }

}

export class Calendar {
}
