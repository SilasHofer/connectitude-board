import { Component, Input, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CommentBoardComponent, CommentBoard } from '../../components/comment-board/comment-board';
import { GreenCrossStateService } from './green-cross-state.service';
import { WidgetLiveUpdatesService } from '../../services/widget-live-updates.service';
@Component({
  selector: 'app-greenCross',
  standalone: true,
  providers: [WidgetLiveUpdatesService],
  imports: [CommonModule, CommentBoardComponent],
  templateUrl: './greencross.html',
  styleUrl: './greencross.scss',
  styles: [`:host { display: block; width: 100%; height: 100%; }`]
})

export class GreenCross implements OnInit, OnDestroy {
  // Dont know how the type will look yet so I just put the variable here :)
  @Input()type: string = "Safety"
  @Input()commentToggle: boolean = true
  @Input()aiComment: string = ''
  @Input()widgetId: string = 'default-widget'
  @Input()boardId: string = 'default'
  @Input()productionData: Record<string, number> = {};

  today: Date = new Date();
  currentMonth: number = this.today.getMonth();
  currentYear: number = this.today.getFullYear();
  selected: Set<string> = new Set();
  popupVisible = false;
  popupPosition = { x: 0, y: 0 };
  private COMMENT_STORAGE_KEY = 'greenCrossCommentBoard';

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
    private greenCrossState: GreenCrossStateService,
    private liveUpdates: WidgetLiveUpdatesService
  ) {}

  ngOnInit(): void {
    this.connectRealtime().catch((error) => {
      console.warn('[GreenCross] Realtime connection failed', error);
    });

    this.greenCrossState.get(this.boardId, this.widgetId).subscribe({
      next: (data) => {
        this.productionData = data ?? {};
      },
      error: (error) => {
        console.error('Failed to load green cross state from API', error);
        this.productionData = {};
      }
    });
  }

  ngOnDestroy(): void {
    this.liveUpdates.disconnect().catch(() => {});
  }

  private async connectRealtime(): Promise<void> {
    await this.liveUpdates.connectForWidget({
      boardId: this.boardId,
      widgetId: this.widgetId,
      widgetType: 'green-cross',
      onUpdate: (payload) => {
        this.productionData = (payload ?? {}) as Record<string, number>;
      }
    });

    this.loadCommentBoard();
    this.appendAiCommentIfNeeded();
  }

  months: string[] = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  weekdays: string[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];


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
      return `${this.months[this.currentMonth]} ${this.currentYear}`;
  }

  // Format date as YYYY-MM-DD to match keys in productionData
  formatDateKey(day: number): string {
    const y = this.currentYear;
    const m = (this.currentMonth + 1).toString().padStart(2, '0');
    const d = day.toString().padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  // Do calculations for if the day is OK GOOD or BAD
  calculateDay(production: number | undefined): string {
    if (production === undefined) return 'no-data';
    if (production === 3) return 'bad';
    if (production === 2) return 'ok';
    if (production === 1) return 'good';
    return 'good'; // >100 also considered good
  }

  // Get status for a day based on productionData
  getDayStatus(day: number): string {
    const key = this.formatDateKey(day);
    return this.calculateDay(this.productionData[key]);
  }

  onDayClick(day: number, event: MouseEvent) {
    const key = this.formatDateKey(day);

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

  applyStatus(status: 'good' | 'bad' | 'ok') {
    const valueMap = {
      good: 1,
      ok: 2,
      bad: 3
    };

    this.selected.forEach((key) => {
      this.productionData[key] = valueMap[status];
    });

    this.greenCrossState.save(this.boardId, this.widgetId, this.productionData).subscribe({
      error: (error) => {
        console.error('Failed to save green cross state', error);
      }
    });

    this.cancelSelection();
  }

  cancelSelection() {
    this.selected.clear();
    this.popupVisible = false;
  }

  isSelected(day: number) {
    return this.selected.has(this.formatDateKey(day));
  }

  onCommentBoardChange(board: CommentBoard): void {
    this.commentBoard = board;
    localStorage.setItem(this.COMMENT_STORAGE_KEY, JSON.stringify(board));
  }

  private loadCommentBoard(): void {
    const saved = localStorage.getItem(this.COMMENT_STORAGE_KEY);
    if (!saved) return;
    try {
      const parsed = JSON.parse(saved);
      if (parsed?.columns?.[0]?.tasks) {
        this.commentBoard = parsed;
      }
    } catch {
      // ignore invalid persisted comment board
    }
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
      id: `ai-comment-${Date.now()}`,
      title: text,
      description: '',
      dayKey,
      order: column.tasks.length,
      createdAt: new Date()
    });

    this.onCommentBoardChange(this.commentBoard);
  }

}
