import { Component, OnInit } from '@angular/core';
import { CalendarComponent } from '../components/calendar/calendar';
import { ApiService } from '../services/api.service';
import { GreenCrossComponent } from '../components/greencross/greencross';
import { CommonModule } from '@angular/common';
@Component({
  selector: 'app-home',
  imports: [GreenCrossComponent, CalendarComponent, CommonModule],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home implements OnInit {
  MOCK_PRODUCTION_DATA: Record<string, number> = {
    '2026-01-06': 75,
    '2026-01-08': 82,
    '2026-01-12': 95,
    '2026-01-16': 80,
    '2026-01-27': 250,
    '2026-01-22': 50,
    '2026-02-01': 75,
    '2026-02-02': 82,
    '2026-02-03': 95,
    '2026-02-04': 100,
    '2026-02-05': 88,
    '2026-02-06': 92,
    '2026-02-07': 70,
    '2026-02-08': 100,
    '2026-02-09': 85,
    '2026-02-10': 97,
    '2026-02-11': 78,
    '2026-02-12': 105,
    '2026-02-13': 99,
    '2026-02-14': 82,
    '2026-02-15': 91,
    '2026-02-16': 87,
    '2026-02-17': 76,
    '2026-02-18': 95,
    '2026-02-19': 102,
    '2026-02-20': 88,
    '2026-02-21': 80,
    '2026-02-22': 92,
    '2026-02-23': 84,
    '2026-02-24': 99,
    '2026-02-25': 73,
    '2026-02-26': 85,
    '2026-02-27': 108,
    '2026-02-28': 97,
    '2026-03-01': 100,
    '2026-03-02': 82,
    '2026-03-03': 96,
    '2026-03-04': 101,
    '2026-03-05': 87,
    '2026-03-06': 92,
    '2026-03-07': 75,
    '2026-03-08': 108,
    '2026-03-09': 84,
    '2026-03-10': 98,
    '2026-03-11': 77,
    '2026-03-12': 103,
    '2026-03-13': 95,
    '2026-03-14': 81,
    '2026-03-15': 90,
    '2026-03-16': 86,
    '2026-03-17': 79,
    '2026-03-18': 97,
    '2026-03-19': 105,
    '2026-03-20': 89,
    '2026-03-21': 83,
    '2026-03-22': 91,
    '2026-03-23': 85,
    '2026-03-24': 100,
    '2026-03-25': 74,
    '2026-03-26': 88,
    '2026-03-27': 107,
    '2026-03-28': 96,
    '2026-03-29': 90,
    '2026-03-30': 94,
    '2026-03-31': 80,
    '2026-04-01': 79,
    '2026-04-02': 85,
    '2026-04-03': 99,
    '2026-04-04': 102,
    '2026-04-05': 87,
    '2026-04-06': 90,
    '2026-04-07': 72,
    '2026-04-08': 110,
    '2026-04-09': 88,
    '2026-04-10': 96,
    '2026-04-11': 76,
    '2026-04-12': 104,
    '2026-04-13': 94,
    '2026-04-14': 82,
    '2026-04-15': 91,
    '2026-04-16': 87,
    '2026-04-17': 78,
    '2026-04-18': 99,
    '2026-04-19': 103,
    '2026-04-20': 89,
    '2026-04-21': 83,
    '2026-04-22': 92
  };
   MOCK_PRODUCTION_DATA_S: Record<string, number> = {
    '2026-01-06': 1,
    '2026-01-08': 2,
    '2026-01-12': 1,
    '2026-01-16': 1,
    '2026-01-27': 1,
    '2026-01-22': 1,
    '2026-02-01': 1,
    '2026-02-02': 1,
    '2026-02-03': 1,
    '2026-02-04': 1,
    '2026-02-05': 1,
    '2026-02-06': 1,
    '2026-02-07': 1,
    '2026-02-08': 1,
    '2026-02-09': 1,
    '2026-02-10': 1,
    '2026-02-11': 1,
    '2026-02-12': 1,
    '2026-02-13': 1,
    '2026-02-14': 1,
    '2026-02-15': 2,
    '2026-02-16': 1,
    '2026-02-17': 1,
    '2026-02-18': 1,
    '2026-02-19': 1,
    '2026-02-20': 1,
    '2026-02-21': 2,
    '2026-02-22': 1,
    '2026-02-23': 3,
    '2026-02-24': 1,
    '2026-02-25': 1,
    '2026-02-26': 1,
    '2026-02-27': 1,
    '2026-02-28': 1,
    '2026-03-01': 2,
    '2026-03-02': 1,
    '2026-03-03': 1,
    '2026-03-04': 1,
    '2026-03-05': 1,
    '2026-03-06': 1,
    '2026-03-07': 1,
    '2026-03-08': 1,
    '2026-03-09': 1,
    '2026-03-10': 1,
    '2026-03-11': 1,
    '2026-03-12': 1,
    '2026-03-13': 1,
    '2026-03-14': 1,
    '2026-03-15': 1,
    '2026-03-16': 1,
    '2026-03-17': 1,
    '2026-03-18': 2,
    '2026-03-19': 1,
    '2026-03-20': 1,
    '2026-03-21': 1,
    '2026-03-22': 1,
    '2026-03-23': 1,
    '2026-03-24': 1,
    '2026-03-25': 1,
    '2026-03-26': 1,
    '2026-03-27': 1,
    '2026-03-28': 1,
    '2026-03-29': 1,
    '2026-03-30': 1,
    '2026-03-31': 2,
    '2026-04-01': 1,
    '2026-04-02': 1,
    '2026-04-03': 1,
    '2026-04-04': 1,
    '2026-04-05': 1,
    '2026-04-06': 1,
    '2026-04-07': 1,
    '2026-04-08': 1,
    '2026-04-09': 2,
    '2026-04-10': 1,
    '2026-04-11': 1,
    '2026-04-12': 1,
    '2026-04-13': 1,
    '2026-04-14': 1,
    '2026-04-15': 1,
    '2026-04-16': 1,
    '2026-04-17': 1,
    '2026-04-18': 1,
    '2026-04-19': 1,
    '2026-04-20': 1,
    '2026-04-21': 2,
    '2026-04-22': 1
  };

  costProductionData: Record<string, number> = {};
  isLoadingCost = false;
  loadedMonths = new Set<string>();

  constructor(private apiService: ApiService) {}

  ngOnInit() {
    const now = new Date();
    this.loadCostDataForMonth(now.getFullYear(), now.getMonth() + 1);
  }

  onCostMonthChanged(event: { year: number; month: number }) {
    this.loadCostDataForMonth(event.year, event.month);
  }

  loadCostDataForMonth(year: number, month: number) {
    const monthKey = `${year}-${month}`;

    if (this.loadedMonths.has(monthKey)) {
      console.log(`Cost data for ${monthKey} already loaded`);
      return;
    }

    this.isLoadingCost = true;
    console.log(`Loading cost data for ${year}-${month}`);

    const firstDay = new Date(year, month - 1, 1);
    const lastDay = new Date(year, month, 0);
    const today = new Date();
    today.setHours(23, 59, 59);

    const endDate = lastDay < today ? lastDay : today;

    const datePromises: Promise<void>[] = [];

    for (let d = new Date(firstDay); d <= endDate; d.setDate(d.getDate() + 1)) {
      const dateStr = this.formatDate(new Date(d));
      const fromDateTime = `${dateStr}T00:00:00`;
      const toDateTime = `${dateStr}T23:59:59`;

      const promise = this.apiService.getCost(fromDateTime, toDateTime)
        .toPromise()
        .then(response => {
          if (response) {
            this.costProductionData[dateStr] = response.flag === 'green' ? 100 : 0;
          }
        })
        .catch(error => {
          console.error(`Error fetching cost data for ${dateStr}:`, error);
        });

      datePromises.push(promise);
    }

    Promise.all(datePromises).then(() => {
      this.loadedMonths.add(monthKey);
      this.isLoadingCost = false;
      console.log(`Cost data loaded for ${monthKey}:`, this.costProductionData);
    });
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
