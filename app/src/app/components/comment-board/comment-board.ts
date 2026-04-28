import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';

export interface CommentTask {
  id: string;
  title: string;
  description: string;
  dayKey: string;
  order: number;
  createdAt: Date;
}

export interface CommentColumn {
  id: string;
  name: string;
  order: number;
  tasks: CommentTask[];
}

export interface CommentBoard {
  id: string;
  name: string;
  columns: CommentColumn[];
}

type ProductionValue = number | '';

@Component({
  selector: 'app-comment-board',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogModule, InputTextModule, SelectModule],
  templateUrl: './comment-board.html',
  styleUrl: './comment-board.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommentBoardComponent implements OnChanges {
  private readonly knownStatusClasses = [
    'good',
    'ok',
    'bad',
    'no-data',
    'present',
    'absent',
    'late',
    'holiday',
    'weekend'
  ];

  @Input() daysInMonth: number[] = [];
  @Input() currentYear!: number;
  @Input() currentMonth!: number; // 0-based
  @Input() productionData: Record<string, { value: ProductionValue, comments: CommentTask[] }> = {};
  @Input() commentBoard: CommentBoard = {
    id: 'comment-board',
    name: 'Comments',
    columns: [
      {
        id: 'comment-board-column',
        name: 'Comments',
        order: 0,
        tasks: []
      }
    ]
  };

  @Input() colorGood: string = '#82C341';
  @Input() colorOk: string = '#FFEE00';
  @Input() colorBad: string = '#EF5350';

  @Output() commentBoardChange = new EventEmitter<CommentBoard>();


  monthTasksPerColumn: CommentTask[][] = [];

  showCommentDialog = false;
  selectedDay = 1;
  newCommentTitle = '';
  newCommentDescription = '';

  dayOptions: { label: string; value: number }[] = [];

  trackByIndex(index: number): number { return index; }
  trackByTask(_: number, task: CommentTask): string { return task.id; }

  constructor(private elementRef: ElementRef<HTMLElement>) {}

  ngOnChanges(_changes: SimpleChanges): void {
    this.dayOptions = this.daysInMonth.map(d => ({
      label: `${ d }`,
      value: d
    }));

    this.ensureSelectedDayIsValid();
    this.rebuildMonthTasks();
  }

  private rebuildMonthTasks(): void {
    const monthPrefix = `${this.currentYear}-${(this.currentMonth + 1).toString().padStart(2, '0')}-`;
    this.monthTasksPerColumn = this.commentBoard.columns.map(col =>
      col.tasks.filter(task => task.dayKey.startsWith(monthPrefix))
    );
  }

  openCommentDialog() {
    this.showCommentDialog = true;
  }

  closeCommentDialog() {
    this.showCommentDialog = false;
    this.newCommentTitle = '';
    this.newCommentDescription = '';
  }

  addComment() {
    if (!this.selectedDay || !this.newCommentTitle.trim()) return;

    const dayKey = this.formatDateKey(this.selectedDay);
    const comments = this.productionData[dayKey]?.comments || [];
    const newComment: CommentTask = {
      id: `comment-${ Date.now() }`,
      title: this.newCommentTitle.trim(),
      description: this.newCommentDescription.trim(),
      dayKey,
      order: comments.length,
      createdAt: new Date(),
    };

    if (!this.productionData[dayKey]) {
      this.productionData[dayKey] = { value: '', comments: [] };
    }
    this.productionData[dayKey].comments.push(newComment);
    const allTasks: CommentTask[] = Object.values(this.productionData).flatMap(entry => entry.comments || []);
    this.commentBoard.columns[0].tasks = allTasks;
    this.rebuildMonthTasks();
    this.commentBoardChange.emit(this.commentBoard);
    this.closeCommentDialog();
  }

  removeComment(taskId: string) {
    this.commentBoard.columns[0].tasks = this.commentBoard.columns[0].tasks.filter(
      (task) => task.id !== taskId
    );
    this.rebuildMonthTasks();
    this.commentBoardChange.emit(this.commentBoard);
  }

  commentsForCurrentMonth(column: CommentColumn): CommentTask[] {
    const monthPrefix = `${ this.currentYear }-${ (this.currentMonth + 1)
      .toString()
      .padStart(2, '0') }-`;
    return column.tasks.filter((task) => task.dayKey.startsWith(monthPrefix));
  }

  formatDateKey(day: number): string {
    const y = this.currentYear;
    const m = (this.currentMonth + 1).toString().padStart(2, '0');
    const d = day.toString().padStart(2, '0');
    return `${ y }-${ m }-${ d }`;
  }

  getStatusForDayKey(dayKey: string): string {
    const day = this.extractDayFromKey(dayKey);
    if (day === null) {
      return 'no-data';
    }
    return this.findRenderedDayStatus(day);
  }

  getStatusLabel(status: string): string {
    if (status === 'no-data') {
      return 'No Data';
    }
    return status.charAt(0).toUpperCase() + status.slice(1);
  }

  private extractDayFromKey(dayKey: string): number | null {
    const parts = dayKey.split('-');
    if (parts.length !== 3) {
      return null;
    }

    const day = Number.parseInt(parts[2], 10);
    return Number.isNaN(day) ? null : day;
  }

  private findRenderedDayStatus(day: number): string {
    const host = this.elementRef.nativeElement;
    const calendarRoot = host.closest('.calendar');
    if (!calendarRoot) {
      return 'no-data';
    }

    const dayElements = Array.from(calendarRoot.querySelectorAll<HTMLElement>('.days .day'));
    const matchingDay = dayElements.find((element) => this.readDayNumber(element) === day);
    if (!matchingDay) {
      return 'no-data';
    }

    return this.knownStatusClasses.find((statusClass) => matchingDay.classList.contains(statusClass)) ?? 'no-data';
  }

  private readDayNumber(dayElement: HTMLElement): number | null {
    const value = Number.parseInt(dayElement.textContent?.trim() ?? '', 10);
    return Number.isNaN(value) ? null : value;
  }

  private ensureSelectedDayIsValid() {
    if (this.daysInMonth.length === 0) {
      this.selectedDay = 1;
      return;
    }
    if (!this.daysInMonth.includes(this.selectedDay)) {
      this.selectedDay = this.daysInMonth[0];
    }
  }

  getTextColor(bgHex: string): string {
    const hex = bgHex.replace('#', '');
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.5 ? '#000000' : '#ffffff';
  }
}
