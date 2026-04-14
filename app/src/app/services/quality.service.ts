import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';

@Injectable({providedIn: 'root'})
export class QualityService {

  constructor(private apiService: ApiService) {
  }

  getMonthData(year: number, month: number, Id: number, useApi: boolean): Observable<Record<string, number>> {
    const firstDay = `${ year }-${ String(month).padStart(2, '0') }-01`;
    if (useApi) {
      return this.apiService.getQualityFromApi(Id, firstDay);
    }

    return this.apiService.getWidgetCalendarData(Id, firstDay);
  }
}


