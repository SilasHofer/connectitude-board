import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CommentBoardComponent, CommentBoard } from '../../components/comment-board/comment-board';
@Component({
  selector: 'app-greenCross',
  standalone: true,
  imports: [CommonModule, CommentBoardComponent],
  templateUrl: './greencross.html',
  styleUrl: './greencross.scss',
  styles: [`:host { display: block; width: 100%; height: 100%; }`]
})

export class GreenCross implements OnInit{
  // Dont know how the type will look yet so I just put the variable here :)
  @Input()type: string = "Safety"
  @Input()commentToggle: boolean = true
  @Input()productionData: Record<string, number> = {};

  today: Date = new Date();
  currentMonth: number = this.today.getMonth();
  currentYear: number = this.today.getFullYear();

  private STORAGE_KEY = 'greenCrossProductionData';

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

  ngOnInit(): void {
    const savedData = localStorage.getItem(this.STORAGE_KEY);

    if (savedData){
      try {
        this.productionData = JSON.parse(savedData)
      } catch (e) {
        console.error("Failed to pase localstorage data")
        this.productionData = {}
      }
    }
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
  }

  prevMonth() {
    if (this.currentMonth === 0) {
      this.currentMonth = 11;
      this.currentYear--;
    } else {
      this.currentMonth--;
    }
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

  //Make the value of the day change when we click on it, this is will also have a save function later on to save the data to the backend, but for now it will just change the value in the productionData object
  onDayClick(day: number) {
  const key = this.formatDateKey(day);
  const current = this.productionData[key] ?? 0;

  let nextValue = 1;
  if (current === 1) nextValue = 2;
  else if (current === 2) nextValue = 3;
  else nextValue = 1;

  this.productionData[key] = nextValue;

  localStorage.setItem(
    this.STORAGE_KEY,
    JSON.stringify(this.productionData)
  );
}

}
