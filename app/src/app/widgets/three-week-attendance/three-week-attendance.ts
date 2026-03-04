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

  private STORAGE_KEY = 'attendanceData';
  private statusRotation: AttendanceStatus[] = ['present', 'late', 'absent', 'holiday'];

  startMonday = this.getMonday(new Date());
  people: PersonAttendance[] = [];

  ngOnInit() {
    this.loadData();
  }

  onTaskChange(person: PersonAttendance, event: Event) {
    const input = event.target as HTMLInputElement;
    person.task = input.value;
    this.saveData();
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

        this.people = parsed.people.map((person: PersonAttendance) => ({
          ...person,
          days: person.days.map(day => ({
            ...day,
            date: new Date(day.date)
          }))
        }));

        return;
      } catch (e) {
        console.error("Failed to parse attendance data", e);
      }
    }
    this.resetData(currentMonday);
  }

  private saveData() {
    localStorage.setItem(
      this.STORAGE_KEY,
      JSON.stringify({
        startMonday: this.startMonday.toISOString(),
        people: this.people
      })
    );
  }

  private resetData(startMonday: string) {
    this.startMonday = new Date(startMonday);
    this.people = this.generateMockData();
    this.saveData();
  }

  onCellClick(day: AttendanceCell) {
    const currentIndex = this.statusRotation.indexOf(day.status);
    const nextIndex = (currentIndex + 1) % this.statusRotation.length;

    day.status = this.statusRotation[nextIndex];
    this.saveData();
  }

  private generateMockData(): PersonAttendance[] {
    const names = ['F. Cenusa', 'D. Mohagheghifard', 'E. Bakhshi', 'A. Larsson', 'A. Sundvisson', 'S. Hofer', 'M. Ahlin', 'W. Stenqvist', 'N. Moahammadi', 'D. Svensson'];
    const roles = ['Product Owner', 'Scrum Master', 'Backend', 'Database', 'Fullstack', 'Fullstack', 'Frontend', 'UI/UX Designer', 'Frontend', 'Frontend']
    return names.map((name, index) => ({
      name,
      role: roles[index],
      days: this.generate21Days(),
      task: ''
    }));
  }

  private generate21Days(): AttendanceCell[] {
    const days: AttendanceCell[] = [];
    for (let i = 0; i < 21; i++) {
      const date = new Date(this.startMonday);
      date.setDate(this.startMonday.getDate() + i);
      days.push({
        date,
        status: this.randomStatus(),
      });
    }
    return days;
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
}
