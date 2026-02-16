import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
@Component({
  selector: 'app-calendar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './calendar.html',
  styleUrl: './calendar.scss',
})

export class CalendarComponent {
  // Dont know how the type will look yet so I just put the variable here :)
  @Input()type: string = "Default Calendar"

  @Input()productionData: Record<string, number> = {};

  @Output() monthChanged = new EventEmitter<{ year: number; month: number }>();

  today: Date = new Date();
  currentMonth: number = this.today.getMonth();
  currentYear: number = this.today.getFullYear();

  typeFirstLetter = this.type[0]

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
    this.emitMonthChange();
  }

  prevMonth() {
    if (this.currentMonth === 0) {
      this.currentMonth = 11;
      this.currentYear--;
    } else {
      this.currentMonth--;
    }
    this.emitMonthChange();
  }

  private emitMonthChange() {
    this.monthChanged.emit({
      year: this.currentYear,
      month: this.currentMonth + 1
    });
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
    if (production < 80) return 'bad';
    if (production < 90) return 'ok';
    if (production < 100) return 'good';
    return 'good'; // >100 also considered good
  }

  // Get status for a day based on productionData
  getDayStatus(day: number): string {
    const key = this.formatDateKey(day);
    return this.calculateDay(this.productionData[key]);
  }

}

export class Calendar {

}
