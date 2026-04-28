import {ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Input, OnDestroy, OnInit} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fromEvent } from 'rxjs';
import { CommonModule } from '@angular/common';
import { CommentBoard, CommentBoardComponent, CommentTask } from '../../components/comment-board/comment-board';
import { WidgetStateService } from '../../services/widget-state.service';
import { WidgetLiveUpdatesService } from '../../services/widget-live-updates.service';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-greenCross',
  standalone: true,
  providers: [WidgetLiveUpdatesService],
  imports: [CommonModule, CommentBoardComponent, FormsModule],
  templateUrl: './greencross.html',
  styleUrl: './greencross.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`:host {
    display: block;
    width: 100%;
    height: 100%;
  }`]
})

export class GreenCross implements OnInit, OnDestroy {
  private static readonly EMPTY_VALUE = '' as const;
  // Widget type and data
  @Input() type: string = "Safety";
  @Input() commentToggle: boolean = true;
  @Input() aiComment: string = ''
  @Input() productionData: Record<string, { value: number | '', comments: CommentTask[] }> = {};
  @Input() widgetId!: string;
  @Input() boardId!: string;
  @Input() commentBoard: CommentBoard = {
    id: 'green-cross-comments-board',
    name: 'Comments',
    columns: [
      {
        id: 'green-cross-comments-column',
        name: 'Comments',
        order: 0,
        tasks: []
      }
    ]
  };

  today: Date = new Date();
  currentMonth: number = this.today.getMonth();
  currentYear: number = this.today.getFullYear();
  selected: Set<string> = new Set();
  popupVisible = false;
  popupPosition = {x: 0, y: 0};
  popupComment = '';
  popupDay: string | null = null;

  commentPopupVisible = false;
  commentPopupPosition = { x: 0, y: 0 };
  commentPopupItems: CommentTask[] = [];

  constructor(
    private widgetState: WidgetStateService,
    private liveUpdates: WidgetLiveUpdatesService,
    private cdr: ChangeDetectorRef,
    private destroyRef: DestroyRef
  ) {}

  ngOnInit(): void {
    this.syncCommentBoardFromProductionData();
    this.appendAiCommentIfNeeded();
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

  ngOnDestroy(): void {
    this.liveUpdates.disconnect().catch(() => {});
  }

  private normalizeProductionData(rawData: Record<string, any>): Record<string, { value: number | '', comments: CommentTask[] }> {
    const normalized: Record<string, { value: number | '', comments: CommentTask[] }> = {};

    for (const [dayKey, entry] of Object.entries(rawData || {})) {
      if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
        const value = this.normalizeValue((entry as any).value);
        const comments = Array.isArray((entry as any).comments) ? (entry as any).comments : [];
        normalized[dayKey] = {
          value,
          comments,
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

  months: string[] = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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

  isToday(day: number): boolean {
    return (
      day == this.today.getDate() &&
      this.currentMonth === this.today.getMonth() &&
      this.currentYear === this.today.getFullYear()
    )
  }

  // This is where we can change the months

  nextMonth() {
    if (this.currentMonth === 11) {
      this.currentMonth = 0;
      this.currentYear++
    } else {
      this.currentMonth++
    }
    this.cancelSelection();
  }

  prevMonth() {
    if (this.currentMonth === 0) {
      this.currentMonth = 11;
      this.currentYear--;
    } else {
      this.currentMonth--;
    }
    this.cancelSelection();
  }

  // get the current month
  get displayedDate(): string {
    return `${ this.months[this.currentMonth] } ${ this.currentYear }`;
  }

  // Format date as YYYY-MM-DD to match keys in productionData
  formatDateKey(day: number): string {
    const y = this.currentYear;
    const m = (this.currentMonth + 1).toString().padStart(2, '0');
    const d = day.toString().padStart(2, '0');
    return `${ y }-${ m }-${ d }`;
  }

  // Do calculations for if the day is OK GOOD or BAD
  calculateDay(entry: { value: number | '', comments: CommentTask[] } | undefined): string {
    if (!entry || entry.value === undefined || entry.value === GreenCross.EMPTY_VALUE) return 'no-data';
    if (entry.value === 3) return 'bad';
    if (entry.value === 2) return 'ok';
    if (entry.value === 1) return 'good';
    return 'no-data';
  }

  // Get status for a day based on productionData
  getDayStatus(day: number): string {
    const key = this.formatDateKey(day);
    return this.calculateDay(this.productionData[key]);
  }

  onDayClick(day: number, event: MouseEvent) {
    const key = this.formatDateKey(day);
    this.popupDay = key;
    this.selected.clear();
    this.selected.add(key);
    this.popupPosition = { x: event.clientX, y: event.clientY };
    this.popupVisible = true;
    this.popupComment = '';
  }

  applyStatus(status: 'good' | 'bad' | 'ok') {
    const valueMap = { good: 1, ok: 2, bad: 3 };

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
    this.saveToApi();
    this.cancelSelection();
  }

  clearStatus() {
    this.selected.forEach((key) => {
      if (!this.productionData[key]) {
        this.productionData[key] = { value: GreenCross.EMPTY_VALUE, comments: [] };
      } else {
        this.productionData[key].value = GreenCross.EMPTY_VALUE;
      }
    });

    this.saveToApi();
    this.cancelSelection();
  }

  cancelSelection() {
    this.selected.clear();
    this.popupVisible = false;
    this.popupComment = '';
    this.popupDay = null;
  }


  isSelected(day: number) {
    return this.selected.has(this.formatDateKey(day));
  }

  onCommentBoardChange(updatedBoard: { columns: { tasks: CommentTask[] }[] }) {
    if (!updatedBoard || !updatedBoard.columns || updatedBoard.columns.length === 0) return;
    const tasks = updatedBoard.columns[0].tasks;
    this.commentBoard.columns[0].tasks = tasks;
    Object.keys(this.productionData).forEach(key => {
      if (this.productionData[key]) this.productionData[key].comments = [];
    });
    tasks.forEach(task => {
      if (!this.productionData[task.dayKey]) {
        this.productionData[task.dayKey] = { value: GreenCross.EMPTY_VALUE, comments: [] };
      }
      this.productionData[task.dayKey].comments.push(task);
    });
    this.saveToApi();
  }

  private loadFromApi(): void {
    if (!this.boardId || !this.widgetId) return;
    this.widgetState.get<Record<string, { value: number | ''; comments: CommentTask[] }>>('green-cross', this.boardId, this.widgetId).subscribe({
      next: (saved) => {
        if (!saved) return;
        this.productionData = { ...this.productionData, ...this.normalizeProductionData(saved) };
        this.syncCommentBoardFromProductionData();
        this.cdr.markForCheck();
      },
      error: () => {}
    });
  }

  private saveToApi(): void {
    if (!this.boardId || !this.widgetId) return;
    this.widgetState.save('green-cross', this.boardId, this.widgetId, this.productionData).subscribe({
      error: (err) => console.error('[GreenCross] Failed to save state', err)
    });
  }

  private connectRealtime(): void {
    if (!this.boardId || !this.widgetId) return;
    this.liveUpdates.connectForWidget({
      boardId: this.boardId,
      widgetId: this.widgetId,
      widgetType: 'green-cross',
      onUpdate: (payload) => {
        const incoming = payload as Record<string, { value: number | ''; comments: CommentTask[] }>;
        if (!incoming) return;
        this.productionData = { ...this.productionData, ...incoming };
        this.syncCommentBoardFromProductionData();
        this.cdr.markForCheck();
      }
    }).catch(err => console.warn('[GreenCross] Realtime connection failed', err));
  }

  private normalizeValue(rawValue: unknown): number | '' {
    if (rawValue === '' || rawValue === null || rawValue === undefined) {
      return GreenCross.EMPTY_VALUE;
    }

    const numeric = Number(rawValue);
    return Number.isFinite(numeric) ? numeric : GreenCross.EMPTY_VALUE;
  }

  private syncCommentBoardFromProductionData(): void {
    const tasks = Object.values(this.productionData)
      .flatMap(entry => entry.comments || [])
      .sort((a, b) => a.dayKey.localeCompare(b.dayKey));
    this.commentBoard.columns[0].tasks = tasks;
  }

  private appendAiCommentIfNeeded(): void {
    const text = this.aiComment?.trim();
    if (!text) return;

    const dayKey = this.formatDateKey(this.today.getDate());
    const column = this.commentBoard.columns[0];
    const exists = column.tasks.some(task =>
      task.dayKey === dayKey && task.title.trim().toLowerCase() === text.toLowerCase()
    );
    if (exists) return;

    column.tasks.push({
      id: `ai-comment-${ Date.now() }`,
      title: text,
      description: '',
      dayKey,
      order: column.tasks.length,
      createdAt: new Date()
    });

    this.onCommentBoardChange(this.commentBoard);
  }

  getCommentCount(day: number): number {
    return this.productionData[this.formatDateKey(day)]?.comments?.length ?? 0;
  }

  onCommentBadgeClick(day: number, event: MouseEvent) {
    event.stopPropagation();
    const key = this.formatDateKey(day);
    this.commentPopupItems = this.productionData[key]?.comments ?? [];
    this.commentPopupPosition = { x: event.clientX, y: event.clientY };
    this.commentPopupVisible = true;
  }

}
