import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class DeliveryService {

  constructor(private apiService: ApiService) {}

  getMonthData(year: number, month: number, nodeId: number, useApi: boolean): Observable<Record<string, number>> {
    const firstDay = `${year}-${String(month).padStart(2, '0')}-01`;
    return this.apiService.getDelivery(nodeId, firstDay);
  }
}
