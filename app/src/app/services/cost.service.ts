import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class CostService {

  constructor(private apiService: ApiService) {}

  getMonthData(year: number, month: number, useApi: boolean): Observable<Record<string, number>> {
    const firstDay = `${year}-${String(month).padStart(2, '0')}-01`;
    return this.apiService.getCostFromApi(firstDay);
  }
}
