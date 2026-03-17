import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';

export interface WasteStatusResponse {
  flag: string;
  totalWaste: number;
  eventCount: number;
  from: string;
  to: string;
}

export type DeliveryResponse = Record<string, number>;

export interface NavLayout {
  id: string;
  name: string;
}

export interface NavBoard {
  id: string;
  name: string;
  layouts: NavLayout[];
}

export interface NavRoom {
  id: string;
  name: string;
  boards: NavBoard[];
}

export interface NavFacility {
  id: string;
  name: string;
  rooms: NavRoom[];
}

export interface NavigationTree {
  facilities: NavFacility[];
}

export interface LayoutWidgetDto {
  type: string | null;
  posX: number;
  posY: number;
  width: number;
  height: number;
  inputs?: Record<string, unknown>;
}

export interface LayoutDto {
  name: string;
  displayName?: string;
  widgets: LayoutWidgetDto[];
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  // Works for both local dev (proxied) and production (same origin)
  private readonly baseUrl = '/api';
  private readonly useNavigationTreeMock = false;

  private readonly mockNavigationTree: NavigationTree = {
    facilities: [
      {
        id: '1',
        name: 'Facility 1',
        rooms: [
          {
            id: '1',
            name: 'Room 1',
            boards: [
              {
                id: '1',
                name: 'Board 1',
                layouts: [
                  { id: '1', name: 'Layout 1' },
                  { id: '2', name: 'Layout 2' },
                ],
              },
              {
                id: '2',
                name: 'Board 2',
                layouts: [
                  { id: '12', name: 'Layout 12' },
                  { id: '13', name: 'Layout 13' },
                ],
              },
            ],
          },
          {
            id: '2',
            name: 'Room 2',
            boards: [
              {
                id: '3',
                name: 'Board 3',
                layouts: [
                  { id: '3', name: 'Layout 3' },
                  { id: '4', name: 'Layout 4' },
                ],
              },
              {
                id: '4',
                name: 'Board 4',
                layouts: [
                  { id: '14', name: 'Layout 14' },
                  { id: '15', name: 'Layout 15' },
                ],
              },
            ],
          },
        ],
      },
      {
        id: '2',
        name: 'Facility 2',
        rooms: [
          {
            id: '3',
            name: 'Room 3',
            boards: [
              {
                id: '5',
                name: 'Board 5',
                layouts: [
                  { id: '5', name: 'Layout 5' },
                  { id: '6', name: 'Layout 6' },
                ],
              },
              {
                id: '6',
                name: 'Board 6',
                layouts: [
                  { id: '16', name: 'Layout 16' },
                  { id: '17', name: 'Layout 17' },
                ],
              },
            ],
          },
          {
            id: '4',
            name: 'Room 4',
            boards: [
              {
                id: '7',
                name: 'Board 7',
                layouts: [
                  { id: '7', name: 'Layout 7' },
                  { id: '8', name: 'Layout 8' },
                ],
              },
              {
                id: '8',
                name: 'Board 8',
                layouts: [
                  { id: '9', name: 'Layout 9' },
                  { id: '10', name: 'Layout 10' },
                  { id: '11', name: 'Layout 11' },
                ],
              },
            ],
          },
        ],
      },
    ],
  };

  constructor(private http: HttpClient) {}

  getMachines(): Observable<any> {
    return this.http.get(`${this.baseUrl}/machines`);
  }

  getQuality(nodeId: number, from: string): Observable<DeliveryResponse> {
    let url =  `${this.baseUrl}/quality?nodeId=${nodeId}&from=${from}`;

    return this.http.get<DeliveryResponse>(url);
  }

  getCost(from: string): Observable<DeliveryResponse> {
    let url = `${this.baseUrl}/cost?from=${from}`;

    return this.http.get<DeliveryResponse>(url);
  }

  getDelivery(nodeId: number, from: string): Observable<DeliveryResponse> {
    let url =  `${this.baseUrl}/delivery?nodeId=${nodeId}&from=${from}`;

    return this.http.get<DeliveryResponse>(url);
  }

  getHealth(): Observable<any> {
    return this.http.get(`${this.baseUrl}/health`);
  }

  getLayouts(): Observable<LayoutDto[]> {
    return this.http.get<LayoutDto[]>(`${this.baseUrl}/layout`);
  }

  getLayout(name: string): Observable<LayoutDto> {
    return this.http.get<LayoutDto>(`${this.baseUrl}/layout/${encodeURIComponent(name)}`);
  }

  createLayout(layout: LayoutDto): Observable<LayoutDto> {
    return this.http.post<LayoutDto>(`${this.baseUrl}/layout`, layout);
  }

  updateLayout(name: string, layout: LayoutDto): Observable<LayoutDto> {
    return this.http.put<LayoutDto>(`${this.baseUrl}/layout/${encodeURIComponent(name)}`, layout);
  }

  deleteLayout(name: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/layout/${encodeURIComponent(name)}`);
  }

  getNavigationTree(): Observable<NavigationTree> {
    if (this.useNavigationTreeMock) {
      return of(this.mockNavigationTree);
    }

    return this.http.get<NavigationTree>(`${this.baseUrl}/navigation-tree`);
  }
}
