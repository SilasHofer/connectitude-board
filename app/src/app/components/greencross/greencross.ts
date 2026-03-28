import { CommonModule } from '@angular/common';
import { Component, Input, OnInit } from '@angular/core';
import { Observable, of } from 'rxjs';
import { ApiService } from '../../services/api.service';
@Component({
  selector: 'app-greenCross',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './greencross.html',
  styleUrl: './greencross.scss',
})



export class GreenCrossComponent implements OnInit {
  @Input() type: string = "Green Cross";
  @Input() widgetId?: number;

  productionData: Record<string, number> = {};
  today: Date = new Date();
  currentMonth: number = this.today.getMonth();
  currentYear: number = this.today.getFullYear();
  isLoading = false;
  loadedMonths = new Set<string>();

  private STORAGE_KEY = 'greenCrossProductionData';

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    // On first load, if localStorage is empty, initialize it from backend data for the current month
    const savedData = localStorage.getItem(this.STORAGE_KEY);
    if (!savedData) {
      // Fetch all backend data for this widget (for all months, or just current month)
      if (this.widgetId) {
        // We'll fetch all data for the current year (could be optimized)
        const year = this.currentYear;
        const months = Array.from({ length: 12 }, (_, i) => i + 1);
        let merged: Record<string, number> = {};
        let completed = 0;
        months.forEach(month => {
          this.api.getWidgetCalendarData(this.widgetId!, `${year}-${String(month).padStart(2, '0')}-01`).subscribe({
            next: (dbData) => {
              merged = { ...merged, ...dbData };
            },
            complete: () => {
              completed++;
              if (completed === months.length) {
                // Only set localStorage if still empty (user may have interacted)
                if (!localStorage.getItem(this.STORAGE_KEY)) {
                  localStorage.setItem(this.STORAGE_KEY, JSON.stringify(merged));
                }
                this.loadMonth(this.currentYear, this.currentMonth + 1);
              }
            },
            error: () => {
              completed++;
              if (completed === months.length) {
                if (!localStorage.getItem(this.STORAGE_KEY)) {
                  localStorage.setItem(this.STORAGE_KEY, JSON.stringify(merged));
                }
                this.loadMonth(this.currentYear, this.currentMonth + 1);
              }
            }
          });
        });
        return;
      }
    }
    this.loadMonth(this.currentYear, this.currentMonth + 1);
  }

  // Fetches only from localStorage (source of truth after init)
  fetchData = (year: number, month: number): Observable<Record<string, number>> => {
    let localData: Record<string, number> = {};
    const savedData = localStorage.getItem(this.STORAGE_KEY);
    if (savedData) {
      try {
        localData = JSON.parse(savedData);
      } catch {
        localData = {};
      }
    }
    return of(localData);
  }

  loadMonth(year: number, month: number) {
    const monthKey = `${year}-${month}`;
    if (this.loadedMonths.has(monthKey)) {
      return;
    }
    this.isLoading = true;
    this.fetchData(year, month).subscribe({
      next: (data) => {
        this.productionData = { ...this.productionData, ...data };
        this.loadedMonths.add(monthKey);
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
      }
    });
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
    return 'good';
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

  // Call this on layout save to persist localStorage data to backend
  saveToBackend() {
    if (!this.widgetId) return;
    const savedData = localStorage.getItem(this.STORAGE_KEY);
    let localData: Record<string, number> = {};
    if (savedData) {
      try {
        localData = JSON.parse(savedData);
      } catch {
        localData = {};
      }
    }
    this.api.saveWidgetCalendarDataBatch(this.widgetId, localData).subscribe({
      next: () => {
        // Clear localStorage after successful save
        localStorage.removeItem(this.STORAGE_KEY);
      },
      error: () => {
        // Optionally handle error
      }
    });
  }

}
