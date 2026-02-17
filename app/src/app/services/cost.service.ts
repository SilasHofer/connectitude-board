import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { forkJoin } from 'rxjs';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class CostService {

  constructor(private apiService: ApiService) {}

  getMonthData(year: number, month: number): Observable<Record<string, number>> {
    const firstDay = new Date(year, month - 1, 1);
    const lastDay = new Date(year, month, 0);
    const today = new Date();
    today.setHours(23, 59, 59);
    const endDate = lastDay < today ? lastDay : today;

    const requests: Record<string, Observable<Record<string, number>>> = {};

    for (let d = new Date(firstDay); d <= endDate; d.setDate(d.getDate() + 1)) {
      const dateStr = this.formatDate(new Date(d));
      requests[dateStr] = this.apiService.getCost(`${dateStr}T00:00:00`, `${dateStr}T23:59:59`).pipe(
        map(response => ({ [dateStr]: response.flag === 'green' ? 100 : 0 }))
      );
    }

    return forkJoin(requests).pipe(
      map(results => Object.assign({}, ...Object.values(results)))
    );
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
