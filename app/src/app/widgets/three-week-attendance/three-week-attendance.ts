import { Component, OnInit, OnDestroy, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { WidgetStateService } from '../../services/widget-state.service';
import { WidgetLiveUpdatesService } from '../../services/widget-live-updates.service';
import * as signalR from '@microsoft/signalr';

type AttendanceStatus = 'present' | 'absent' | 'sick' | 'late' | 'holiday' | 'weekend';

interface AttendanceCell {
  date: Date;
  status: AttendanceStatus;
}

interface PersonAttendance {
  name: string;
  role: string;
  days: AttendanceCell[];
  task?: string;
}

@Component({
  selector: 'app-three-week-attendance',
  standalone: true,
  providers: [WidgetLiveUpdatesService],
  imports: [CommonModule],
  templateUrl: './three-week-attendance.html',
  styleUrl: './three-week-attendance.scss',
})
export class ThreeWeekAttendanceComponent implements OnInit, OnDestroy {
  @Input() widgetId: string = 'default-widget';
  @Input() boardId: string = 'default';
  @Input() showTasks: boolean = false;
  @Input() showRoles: boolean = false;
  @Input() attendanceUpdates?: unknown;

  daysPerWeek: 5 | 6 | 7 = 5;

  private readonly widgetType = 'three-week-attendance';
  private todoConnection?: signalR.HubConnection;
  private todoWidgetId: string | null = null;

  selected: Set<AttendanceCell> = new Set();
  popupVisible = false;
  popupPosition = {x: 0, y: 0};

  startMonday = this.getMonday(new Date());
  people: PersonAttendance[] = [];

  constructor(
    private widgetStateService: WidgetStateService,
    private liveUpdates: WidgetLiveUpdatesService
  ) {}

  ngOnInit() {
    this.loadData();
    this.liveUpdates.connectForWidget({
      boardId: this.boardId,
      widgetId: this.widgetId,
      widgetType: this.widgetType,
      onUpdate: (payload) => { if (payload) this.applyState(payload); }
    }).catch(err => console.warn('[ThreeWeekAttendance] Realtime connection failed', err));
    void this.connectTodoRealtime();
  }

  ngOnDestroy() {
    this.liveUpdates.disconnect().catch(() => {});
    this.todoConnection?.stop().catch(() => {});
  }

  private async loadData() {
    const currentMonday = this.getMonday(new Date()).toISOString();
    try {
      const saved = await firstValueFrom(
        this.widgetStateService.get<{ startMonday: string; daysPerWeek: 5 | 6 | 7; people: PersonAttendance[] }>(
          this.widgetType, this.boardId, this.widgetId
        )
      );

      if (saved?.people) {
        const savedDate = new Date(saved.startMonday).toISOString().slice(0, 10);
        const currentDate = new Date(currentMonday).toISOString().slice(0, 10);
        if (savedDate !== currentDate) {
          await this.resetData(currentMonday);
          return;
        }
        this.applyState(saved);
        this.applyAiAttendanceUpdates();
        this.loadTasksFromTodoBoard();
        return;
      }
    } catch {
      // Fall through to reset
    }
    await this.resetData(currentMonday);
    this.applyAiAttendanceUpdates();
    this.loadTasksFromTodoBoard();
  }

  private applyState(raw: unknown): void {
    const saved = raw as { startMonday: string; daysPerWeek: 5 | 6 | 7; people: PersonAttendance[] };
    this.startMonday = new Date(saved.startMonday);
    this.daysPerWeek = saved.daysPerWeek ?? 5;
    this.people = saved.people.map((person: PersonAttendance) => ({
      ...person,
      days: person.days.map((day: AttendanceCell) => ({ ...day, date: new Date(day.date) }))
    }));
  }

  private async saveData() {
    await firstValueFrom(
      this.widgetStateService.save(this.widgetType, this.boardId, this.widgetId, {
        startMonday: this.startMonday.toISOString(),
        daysPerWeek: this.daysPerWeek,
        people: this.people
      })
    ).catch(err => console.error('Failed to save attendance data', err));
  }

  private async resetData(startMonday: string) {
    this.startMonday = new Date(startMonday);
    this.people = this.generateDefaultPeople();
    await this.saveData();
  }

  private generateDefaultPeople(): PersonAttendance[] {
    const members = [
      { name: 'F. Cenusa',           role: 'Product Owner' },
      { name: 'D. Mohagheghifard',   role: 'Scrum Master' },
      { name: 'E. Bakhshi',          role: 'Backend' },
      { name: 'A. Larsson',          role: 'Database' },
      { name: 'A. Sundvisson',       role: 'Fullstack' },
      { name: 'S. Hofer',            role: 'Fullstack' },
      { name: 'M. Ahlin',            role: 'Frontend' },
      { name: 'W. Stenqvist',        role: 'UI/UX Designer' },
      { name: 'N. Moahammadi',       role: 'Frontend' },
      { name: 'D. Svensson',         role: 'Frontend' },
    ];

    return members.map(m => ({
      name: m.name,
      role: m.role,
      task: '',
      days: Array.from({ length: 21 }, (_, i) => {
        const date = new Date(this.startMonday);
        date.setDate(this.startMonday.getDate() + i);
        return { date, status: 'present' as AttendanceStatus };
      })
    }));
  }

  onCellClick(day: AttendanceCell, event: MouseEvent) {
    if (day.status === 'weekend') return;

    if (this.selected.has(day)) {
      this.selected.delete(day);
    } else {
      this.selected.add(day);
    }

    if (this.selected.size > 0) {
      this.popupPosition = {x: event.clientX, y: event.clientY};
      this.popupVisible = true;
    } else {
      this.popupVisible = false;
    }
  }

  applyStatus(status: AttendanceStatus) {
    this.selected.forEach(cell => cell.status = status);
    this.saveData().catch(() => {});
    this.cancelSelection();
  }

  cancelSelection() {
    this.selected.clear();
    this.popupVisible = false;
  }

  isSelected(day: AttendanceCell) {
    return this.selected.has(day);
  }


  getVisibleDays(person: PersonAttendance): AttendanceCell[] {
    const result: AttendanceCell[] = [];
    for (let week = 0; week < 3; week++) {
      for (let d = 0; d < this.daysPerWeek; d++) {
        result.push(person.days[week * 7 + d]);
      }
    }
    return result;
  }

  private getMonday(date: Date): Date {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    const day = d.getDay();
    const diff = (day + 6) % 7;
    d.setDate(d.getDate() - diff);
    return d;
  }

  getDayLabel(date: Date): string {
    return date.toLocaleDateString('en-GB', {weekday: 'short'});
  }

  getDateLabel(date: Date): string {
    return date.getDate().toString();
  }

  get headerDays(): AttendanceCell[] {
    return this.people[0] ? this.getVisibleDays(this.people[0]) : [];
  }

  isWeekDivider(index: number): boolean {
    return index === this.daysPerWeek || index === this.daysPerWeek * 2;
  }

  setWorkdays(days: 5 | 6 | 7) {
    if (this.daysPerWeek === days) return;
    this.daysPerWeek = days;
    this.saveData().catch(() => {});
  }

  getDayDominantStatus(dayIndex: number): AttendanceStatus {
    const priority: Record<string, number> = {holiday: 4, absent: 3, late: 2, present: 1};
    const counts: Partial<Record<AttendanceStatus, number>> = {};
    for (const person of this.people) {
      const day = this.getVisibleDays(person)[dayIndex];
      if (!day || day.status === 'weekend') continue;
      counts[day.status] = (counts[day.status] ?? 0) + 1;
    }
    const entries = Object.entries(counts) as [AttendanceStatus, number][];
    if (!entries.length) return 'present';
    return entries.sort((a, b) =>
      b[1] !== a[1] ? b[1] - a[1] : priority[b[0]] - priority[a[0]]
    )[0][0];
  }

  private loadTasksFromTodoBoard() {
    const tryLoadFromWidgetState = async () => {
      const widgetId = this.todoWidgetId ?? this.getTodoWidgetIdFromLayoutStore();
      if (!widgetId || !this.boardId) {
        return false;
      }

      try {
        const board = await firstValueFrom(this.widgetStateService.get<any>('todo', this.boardId, widgetId));
        this.applyTasksFromTodoBoard(board);
        return true;
      } catch (e) {
        console.error('Failed to load tasks from todo widget state', e);
        return false;
      }
    };

    void tryLoadFromWidgetState().then(loaded => {
      if (loaded) {
        return;
      }

      const saved = localStorage.getItem('todo-board');
      if (!saved) return;

      try {
        this.applyTasksFromTodoBoard(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to load tasks from todo board', e);
      }
    });
  }

  private getTodoWidgetIdFromLayoutStore(): string | null {
    try {
      const store = JSON.parse(localStorage.getItem('dashboard-layouts') || '{}');
      const layout = store?.[this.boardId];
      const todoWidget = layout?.widgets?.find((widget: any) => widget?.componentType === 'todo');
      return typeof todoWidget?.id === 'string' ? todoWidget.id : null;
    } catch {
      return null;
    }
  }

  private async connectTodoRealtime(): Promise<void> {
    this.todoWidgetId = this.getTodoWidgetIdFromLayoutStore();
    if (!this.boardId || !this.todoWidgetId) {
      return;
    }

    this.todoConnection = new signalR.HubConnectionBuilder()
      .withUrl('/api/remote-control-hub')
      .withAutomaticReconnect([0, 2000, 5000, 10000])
      .build();

    this.todoConnection.on('WidgetUpdated', (event: { widgetType?: string; widgetId?: string; data?: unknown }) => {
      if (event?.widgetType !== 'todo') return;
      if (event.widgetId && event.widgetId !== this.todoWidgetId) return;

      this.applyTasksFromTodoBoard(event.data);
    });

    this.todoConnection.onreconnected(async () => {
      if (!this.todoWidgetId) return;
      await this.todoConnection?.invoke('JoinScopedUpdates', 'widget', this.boardId, this.todoWidgetId);
    });

    try {
      await this.todoConnection.start();
      await this.todoConnection.invoke('JoinScopedUpdates', 'widget', this.boardId, this.todoWidgetId);
    } catch (err) {
      console.warn('[ThreeWeekAttendance] TODO realtime connection failed', err);
    }
  }

  private applyTasksFromTodoBoard(board: any): void {
    const parseName = (name: string) => {
      const parts = name.trim().split(/[\s.]+/).filter(Boolean);
      return {
        first: parts[0]?.toLowerCase() ?? '',
        last: parts[parts.length - 1]?.toLowerCase() ?? ''
      };
    };

    const matches = (personName: string, assigneeName: string) => {
      const p = parseName(personName);
      const a = parseName(assigneeName);
      return p.last === a.last && p.first[0] === a.first[0];
    };

    if (!board?.columns) return;

    const tasksByPerson: Record<string, string[]> = {};

    for (const column of board.columns) {
      if (column.name === 'Done') continue;
      for (const task of column.tasks ?? []) {
        for (const assignee of (task.assignees ?? [])) {
          if (!assignee?.name) continue;
          if (!tasksByPerson[assignee.name]) tasksByPerson[assignee.name] = [];
          tasksByPerson[assignee.name].push(task.title);
        }
      }
    }

    for (const person of this.people) {
      const match = Object.entries(tasksByPerson).find(([assigneeName]) =>
        matches(person.name, assigneeName)
      );
      person.task = match?.[1].join(', ') ?? '';
    }
  }

  getTaskList(person: PersonAttendance): string[] {
    return person.task ? person.task.split(',').map(t => t.trim()).filter(Boolean) : [];
  }

  private applyAiAttendanceUpdates(): void {
    const updates = this.parseAttendanceUpdates(this.attendanceUpdates);
    if (!updates.length || !this.people.length) return;

    let changed = false;
    for (const update of updates) {
      const targetPerson = this.findPerson(update.person);
      if (!targetPerson) continue;

      const dayNumber = update.day != null ? this.normalizeDay(update.day) : null;
      const isoDate = this.normalizeIsoDate(update.date);
      if (!dayNumber && !isoDate) continue;

      const status = this.normalizeStatus(update.status);
      if (!status) continue;

      const targetCell = targetPerson.days.find(cell => {
        if (isoDate) {
          return cell.date.toISOString().slice(0, 10) === isoDate;
        }
        return cell.date.getDate() === dayNumber;
      });
      if (!targetCell || targetCell.status === 'weekend') continue;

      targetCell.status = status;
      changed = true;
    }

    if (changed) {
      this.saveData().catch(() => {});
    }
  }

  private parseAttendanceUpdates(raw: unknown): Array<{
    person: string;
    day?: number | string;
    date?: string;
    status: string
  }> {
    if (!raw) return [];

    if (Array.isArray(raw)) {
      return raw
        .filter(v => v && typeof v === 'object')
        .map(v => this.normalizeAttendanceUpdateObject(v as Record<string, unknown>))
        .filter((v): v is { person: string; day?: number | string; date?: string; status: string } => v !== null);
    }

    if (typeof raw === 'object' && raw !== null) {
      const normalized = this.normalizeAttendanceUpdateObject(raw as Record<string, unknown>);
      return normalized ? [normalized] : [];
    }

    if (typeof raw === 'string') {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed
            .filter(v => v && typeof v === 'object')
            .map(v => this.normalizeAttendanceUpdateObject(v as Record<string, unknown>))
            .filter((v): v is { person: string; day?: number | string; date?: string; status: string } => v !== null);
        }

        if (parsed && typeof parsed === 'object') {
          const normalized = this.normalizeAttendanceUpdateObject(parsed as Record<string, unknown>);
          return normalized ? [normalized] : [];
        }
      } catch {
        return [];
      }
    }

    return [];
  }

  private findPerson(name: string): PersonAttendance | undefined {
    const normalized = name.trim().toLowerCase();
    if (!normalized) return undefined;

    const direct = this.people.find(p => p.name.trim().toLowerCase() === normalized);
    if (direct) return direct;

    const parse = (value: string) => value.trim().toLowerCase().split(/[\s.]+/).filter(Boolean);
    const targetParts = parse(normalized);
    const targetLast = targetParts[targetParts.length - 1] ?? '';
    const targetFirstInitial = targetParts[0]?.[0] ?? '';

    return this.people.find(person => {
      const p = parse(person.name);
      const pLast = p[p.length - 1] ?? '';
      const pFirstInitial = p[0]?.[0] ?? '';
      return pLast === targetLast && pFirstInitial === targetFirstInitial;
    });
  }

  private normalizeDay(day: number | string): number | null {
    if (typeof day === 'number' && Number.isFinite(day) && day > 0 && day <= 31) {
      return day;
    }

    if (typeof day === 'string') {
      const match = day.match(/\d+/);
      if (!match) return null;
      const parsed = Number.parseInt(match[0], 10);
      return Number.isFinite(parsed) && parsed > 0 && parsed <= 31 ? parsed : null;
    }

    return null;
  }

  private normalizeStatus(status: string): AttendanceStatus | null {
    const normalized = status.trim().toLowerCase();
    if (normalized === 'present' || normalized === 'absent' || normalized === 'late' || normalized === 'holiday') {
      return normalized;
    }

    if (normalized === 'vacation' || normalized === 'on leave' || normalized === 'leave') {
      return 'holiday';
    }

    return null;
  }

  private normalizeIsoDate(raw: unknown): string | null {
    if (typeof raw !== 'string') return null;
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed.toISOString().slice(0, 10);
  }

  private normalizeAttendanceUpdateObject(
    raw: Record<string, unknown>
  ): { person: string; day?: number | string; date?: string; status: string } | null {
    const personRaw = raw['person'] ?? raw['name'] ?? raw['worker'] ?? raw['employee'] ?? raw['personName'];
    const statusRaw = raw['status'] ?? raw['attendanceStatus'];
    const dayRaw = raw['day'] ?? raw['dateDay'] ?? raw['dayOfMonth'];
    const dateRaw = raw['date'] ?? raw['isoDate'] ?? raw['fullDate'];

    if (typeof personRaw !== 'string' || typeof statusRaw !== 'string') {
      return null;
    }

    const update: { person: string; day?: number | string; date?: string; status: string } = {
      person: personRaw,
      status: statusRaw,
    };

    if (typeof dayRaw === 'string' || typeof dayRaw === 'number') {
      update.day = dayRaw;
    }

    if (typeof dateRaw === 'string') {
      update.date = dateRaw;
    }

    return update;
  }
}
