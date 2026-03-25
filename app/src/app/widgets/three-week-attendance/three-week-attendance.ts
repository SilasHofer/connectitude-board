import { Component, OnInit, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

type AttendanceStatus = 'present' | 'absent' | 'late' | 'holiday' | 'weekend';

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
  imports: [CommonModule],
  templateUrl: './three-week-attendance.html',
  styleUrl: './three-week-attendance.scss',
})
export class ThreeWeekAttendanceComponent implements OnInit {
  @Input() showTasks: boolean = false;
  @Input() showRoles: boolean = false;

  daysPerWeek: 5 | 6 | 7 = 5;


  private STORAGE_KEY = 'attendanceData';

  selected: Set<AttendanceCell> = new Set();
  popupVisible = false;
  popupPosition = {x: 0, y: 0};

  startMonday = this.getMonday(new Date());
  people: PersonAttendance[] = [];

  ngOnInit() {
    this.loadData();
    this.loadTasksFromTodoBoard();
  }

  private loadData() {
    const saved = localStorage.getItem(this.STORAGE_KEY);
    const currentMonday = this.getMonday(new Date()).toISOString();

    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.startMonday !== currentMonday) {
          this.resetData(currentMonday);
          return;
        }
        this.startMonday = new Date(parsed.startMonday);
        this.daysPerWeek = parsed.daysPerWeek ?? 5;
        this.people = parsed.people.map((person: PersonAttendance) => ({
          ...person,
          days: person.days.map((day: AttendanceCell) => ({ ...day, date: new Date(day.date) }))
        }));
        return;
      } catch (e) {
        console.error('Failed to parse attendance data', e);
      }
    }
    this.resetData(currentMonday);
  }

  private saveData() {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify({
      startMonday: this.startMonday.toISOString(),
      daysPerWeek: this.daysPerWeek,
      people: this.people
    }));
  }

  private resetData(startMonday: string) {
    this.startMonday = new Date(startMonday);
    this.people = this.generateMockData();
    this.saveData();
  }

  onCellClick(day: AttendanceCell, event: MouseEvent) {
    if (day.status === 'weekend') return;

    if (this.selected.has(day)) {
      this.selected.delete(day);
    } else {
      this.selected.add(day);
    }

    if (this.selected.size > 0) {
      this.popupPosition = {x: event.clientX, y: event.clientY };
      this.popupVisible = true;
    } else {
      this.popupVisible = false;
    }
  }

  applyStatus(status: AttendanceStatus) {
    this.selected.forEach(cell => cell.status = status);
    this.saveData();
    this.cancelSelection();
  }

  cancelSelection() {
    this.selected.clear();
    this.popupVisible = false;
  }

  isSelected(day: AttendanceCell) {
    return this.selected.has(day);
  }

  private generateMockData(): PersonAttendance[] {
    const names = ['F. Cenusa', 'D. Mohagheghifard', 'E. Bakhshi', 'A. Larsson', 'A. Sundvisson', 'S. Hofer', 'M. Ahlin', 'W. Stenqvist', 'N. Moahammadi', 'D. Svensson'];
    const roles = ['Product Owner', 'Scrum Master', 'Backend', 'Database', 'Fullstack', 'Fullstack', 'Frontend', 'UI/UX Designer', 'Frontend', 'Frontend']
    return names.map((name, index) => ({
      name,
      role: roles[index],
      days: this.generateDays(),
      task: ''
    }));
  }

  private generateDays(): AttendanceCell[] {
    const days: AttendanceCell[] = [];
    for (let i = 0; i < 21; i++) {
      const date = new Date(this.startMonday);
      date.setDate(this.startMonday.getDate() + i);
      days.push({ date, status: this.randomStatus() });
    }
    return days;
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

  private randomStatus(): AttendanceStatus {
    const statuses: AttendanceStatus[] = ['present', 'present', 'present', 'absent', 'late'];
    return statuses[Math.floor(Math.random() * statuses.length)];
  }

  private getMonday(date: Date): Date {
    const d = new Date(date);
    d.setHours(0,0,0,0);
    const day = d.getDay();
    const diff = (day + 6) % 7;
    d.setDate(d.getDate() - diff);
    return d;
  }

  getDayLabel(date: Date): string {
    return date.toLocaleDateString('en-GB', { weekday: 'short' });
  }

  getDateLabel(date: Date): string {
    return date.getDate().toString();
  }

  get weekSize() { return this.daysPerWeek; }

  get headerDays(): AttendanceCell[] {
    return this.people[0] ? this.getVisibleDays(this.people[0]) : [];
  }
  isWeekDivider(index: number): boolean {
    return index === this.daysPerWeek || index === this.daysPerWeek * 2;
  }

  setWorkdays(days: 5 | 6 | 7) {
    if (this.daysPerWeek === days) return;
    this.daysPerWeek = days;
    this.saveData();
  }

  getDayDominantStatus(dayIndex: number): AttendanceStatus {
    const priority: Record<string, number> = { holiday: 4, absent: 3, late: 2, present: 1 };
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
    const saved = localStorage.getItem('todo-board');
    if (!saved) return;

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

    try {
      const board = JSON.parse(saved);
      const tasksByPerson: Record<string, string[]> = {};

      for (const column of board.columns) {
        if (column.name === 'Done') continue;
        for (const task of column.tasks) {
          for (const assignee of (task.assignees ?? [])) {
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
    } catch (e) {
      console.error('Failed to load tasks from todo board', e);
    }
  }

  getTaskList(person: PersonAttendance): string[] {
    return person.task ? person.task.split(',').map(t => t.trim()).filter(Boolean) : [];
  }
}
