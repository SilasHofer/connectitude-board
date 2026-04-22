import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { map } from 'rxjs/operators';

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

export type HierarchyNodeType = 'facility' | 'room' | 'board' | 'layout';

export interface FacilityNode {
  id: number;
  name: string;
  companyId: number | null;
  company: unknown | null;
  rooms: RoomNode[];
}

export interface CreateFacilityBody {
  name: string;
  companyId: number | null;
}

export interface CreateRoomBody {
  name: string;
  facilityId: number;
}

export interface CreateBoardBody {
  name: string;
  roomId: number;
}

export interface CreateLayoutBody {
  name: string;
  boardId: number;
}

interface CreateNodeMap {
  facility: CreateFacilityBody;
  room: CreateRoomBody;
  board: CreateBoardBody;
  layout: CreateLayoutBody;
}

export interface BoardDto {
  layoutId: number;
}

export interface RoomNode {
  id: number;
  name: string;
  facilityId: number;
  facility: unknown | null;
  boards: BoardNode[];
}

export interface BoardNode {
  id: number;
  name: string;
  roomId: number;
  room: unknown | null;
  layouts: LayoutNode[];
}

export interface LayoutNode {
  id: number;
  name: string;
  boardId: number | null;
  board: unknown | null;
}

export type HierarchyNodeResponse = FacilityNode | RoomNode | BoardNode | LayoutNode;

export interface LayoutWidgetDto {
  type: string | null;
  posX: number;
  posY: number;
  width: number;
  height: number;
  comment?: string | null;
  inputs?: Record<string, unknown>;
}

export interface WidgetCalendarDataEntry {
  date: string;
  value: string;
  comment?: string | null;
}

export interface WidgetCalendarDataBatchDto {
  widgetTempId: string;
  data: WidgetCalendarDataEntry[];
}

export interface LayoutDto {
  id?: number;
  name: string;
  displayName?: string;
  boardIds?: number[];
  widgets: LayoutWidgetDto[];
  widgetCalendarDataBatch?: WidgetCalendarDataBatchDto[];
}

// ── AI Command Types ─────────────────────────────────────────
export interface AiCommandRequest {
  layoutName: string;
  command: string;
  context?: {
    boardId?: number;
    facilityId?: number;
  };
}

export interface AiParsedAction {
  type: string;
  widgetType?: string;
  widgetId?: number;
  widgetName?: string;
  comment?: string;
  inputs?: Record<string, unknown>;
  semanticPosition?: string;
  position?: {
    posX?: number;
    posY?: number;
    width?: number;
    height?: number;
  };
}

export interface AiCommandResponse {
  message: string;
  success: boolean;
  requiresClarification: boolean;
  clarificationQuestion?: string;
  actions: AiParsedAction[];
  updatedLayout?: LayoutDto;
}


@Injectable({providedIn: 'root'})
export class ApiService {

    saveWidgetCalendarDataBatch(widgetId: number, data: Record<string, number>): Observable<any> {
      return this.http.post<any>(`${this.baseUrl}/calendar/batch`, {
        widgetId,
        data
      });
    }
  // Works for both local dev (proxied) and production (same origin)
  private readonly baseUrl = '/api';
  private readonly useNavigationTreeMock = false;
  private readonly hierarchyEndpointMap: Record<HierarchyNodeType, string> = {
    facility: 'Facility',
    room: 'Room',
    board: 'Board',
    layout: 'Layout',
  };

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
                  {id: '1', name: 'Layout 1'},
                  {id: '2', name: 'Layout 2'},
                ],
              },
              {
                id: '2',
                name: 'Board 2',
                layouts: [
                  {id: '12', name: 'Layout 12'},
                  {id: '13', name: 'Layout 13'},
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
                  {id: '3', name: 'Layout 3'},
                  {id: '4', name: 'Layout 4'},
                ],
              },
              {
                id: '4',
                name: 'Board 4',
                layouts: [
                  {id: '14', name: 'Layout 14'},
                  {id: '15', name: 'Layout 15'},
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
                  {id: '5', name: 'Layout 5'},
                  {id: '6', name: 'Layout 6'},
                ],
              },
              {
                id: '6',
                name: 'Board 6',
                layouts: [
                  {id: '16', name: 'Layout 16'},
                  {id: '17', name: 'Layout 17'},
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
                  {id: '7', name: 'Layout 7'},
                  {id: '8', name: 'Layout 8'},
                ],
              },
              {
                id: '8',
                name: 'Board 8',
                layouts: [
                  {id: '9', name: 'Layout 9'},
                  {id: '10', name: 'Layout 10'},
                  {id: '11', name: 'Layout 11'},
                ],
              },
            ],
          },
        ],
      },
    ],
  };

  constructor(private http: HttpClient) {
  }

  getMachines(): Observable<any> {
    return this.http.get(`${ this.baseUrl }/machines`);
  }

  /**
   * Fetches calendar data for any widget (Green Cross, etc.) from the backend.
   * Returns a map of date string to value (number).
   */
  getWidgetCalendarData(widgetId: number, from: string): Observable<Record<string, number>> {
    let url = `${ this.baseUrl }/calendar/${ widgetId }?from=${ from }`;
    return this.http.get<any[]>(url).pipe(
      map((dataArr: any[]): Record<string, number> => {
        const result: Record<string, number> = {};
        dataArr.forEach((entry: any) => {
          const dateStr = entry.date || entry.Date;
          const valueNum = Number(entry.value || entry.Value);
          if (dateStr && !isNaN(valueNum)) {
            result[dateStr] = valueNum;
          }
        });
        return result;
      })
    );
  }

  getQualityFromApi(nodeId: number, from: string): Observable<DeliveryResponse> {
    let url = `${ this.baseUrl }/quality?nodeId=${ nodeId }&from=${ from }`;

    return this.http.get<DeliveryResponse>(url);
  }

  getCostFromApi(from: string): Observable<DeliveryResponse> {
    let url = `${ this.baseUrl }/cost?from=${ from }`;

    return this.http.get<DeliveryResponse>(url);
  }

  getDeliveryFromApi(nodeId: number, from: string): Observable<DeliveryResponse> {
    let url = `${ this.baseUrl }/delivery?nodeId=${ nodeId }&from=${ from }`;

    return this.http.get<DeliveryResponse>(url);
  }

  getHealth(): Observable<any> {
    return this.http.get(`${ this.baseUrl }/health`);
  }

  getLayouts(): Observable<LayoutDto[]> {
    return this.http.get<LayoutDto[]>(`${ this.baseUrl }/layout`);
  }

  getLayout(name: string): Observable<LayoutDto> {
    return this.http.get<LayoutDto>(`${ this.baseUrl }/layout/${ encodeURIComponent(name) }`);
  }

  createLayout(layout: LayoutDto, broadcast = false): Observable<LayoutDto> {
    return this.http.post<LayoutDto>(`${ this.baseUrl }/layout?broadcast=${ broadcast }`, layout);
  }

  updateLayout(name: string, layout: LayoutDto, broadcast = false): Observable<LayoutDto> {
    return this.http.put<LayoutDto>(`${ this.baseUrl }/layout/${ encodeURIComponent(name) }?broadcast=${ broadcast }`, layout);
  }

  updateLayoutById(id: number, layout: LayoutDto, broadcast = false): Observable<LayoutDto> {
    return this.http.put<LayoutDto>(`${ this.baseUrl }/layout/${ id }?broadcast=${ broadcast }`, layout);
  }

  deleteLayout(id: number): Observable<void> {
    return this.http.delete<void>(`${ this.baseUrl }/layout/${ id }`);
  }

  deleteNavigationPoint(type: 'facility' | 'room' | 'board', id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${type}/${id}`);
  }

  // For add-navigation-point,
  updateBoardLayout(layoutId: string, boardId: string): Observable<BoardDto> {
    return this.http.put<BoardDto>(
      `${ this.baseUrl }/board/${ encodeURIComponent(boardId) }`,
      {layoutId}
    );
  }

  updateBoard(
    id: string | number,
    body: { name?: string; roomId?: number | null; layoutId?: string | number | null }
  ): Observable<BoardNode> {
    return this.http.put<BoardNode>(`${ this.baseUrl }/board/${ encodeURIComponent(String(id)) }`, body);
  }

  deleteBoard(name: string): Observable<void> {
    return this.http.delete<void>(`${ this.baseUrl }/board/${ encodeURIComponent(name) }`);
  }

  updateNavigationPoint<K extends HierarchyNodeType>(
    type: K,
    id: number,
    body: { name: string }
  ): Observable<any> {
    return this.http.put<any>(
      `${ this.baseUrl }/${ type }/${ id }`,
      body
    );
  }

  addNewNavigationPoint<K extends HierarchyNodeType>(
    type: K,
    body: CreateNodeMap[K]
  ): Observable<any> {
    return this.http.post<any>(
      `${ this.baseUrl }/${ type }`,
      body
    );
  }

  getNavigationTree(): Observable<NavigationTree> {
    if (this.useNavigationTreeMock) {
      return of(this.mockNavigationTree);
    }

    return this.http.get<NavigationTree>(`${ this.baseUrl }/navigation-tree`);
  }

  getNodeByTypeAndId<TNode = HierarchyNodeResponse>(type: string, id: number): Observable<TNode> {
    const normalizedType = this.normalizeHierarchyType(type);
    if (!normalizedType) {
      return throwError(() => new Error(`Unsupported node type '${ type }'.`));
    }

    return this.http.get<TNode>(`${ this.baseUrl }/${ this.hierarchyEndpointMap[normalizedType] }/id/${ id }`);
  }

  private normalizeHierarchyType(type: string): HierarchyNodeType | null {
    const normalized = type.trim().toLowerCase();
    if (
      normalized === 'facility' ||
      normalized === 'room' ||
      normalized === 'board' ||
      normalized === 'layout'
    ) {
      return normalized;
    }

    return null;
  }

  // ── AI Widget Management ─────────────────────────────────
  interpretAiCommand(request: AiCommandRequest): Observable<AiCommandResponse> {
    return this.http.post<AiCommandResponse>(`${ this.baseUrl }/ai/interpret`, request);
  }

  transcribeAudio(audioBlob: Blob): Observable<{ text: string }> {
    const formData = new FormData();
    formData.append('audio', audioBlob, 'recording.wav');
    return this.http.post<{ text: string }>(`${ this.baseUrl }/ai/transcribe`, formData);
  }
}
