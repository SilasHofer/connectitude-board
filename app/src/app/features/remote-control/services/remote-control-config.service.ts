import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable, of, shareReplay } from 'rxjs';
import { RemoteControlConfig, SessionCreatedResponse } from '../models/remote-control.models';

/**
 * Handles REST calls for remote-control session management and
 * resolves environment-aware URLs (local dev, Docker, Azure).
 */
@Injectable({ providedIn: 'root' })
export class RemoteControlConfigService {
  private readonly baseUrl = '/api/remote-control';
  private config$?: Observable<RemoteControlConfig>;

  constructor(private http: HttpClient) {
  }

  /** Fetches (and caches) the remote-control config from the backend. */
  getConfig(): Observable<RemoteControlConfig> {
    if (!this.config$) {
      this.config$ = this.http
        .get<RemoteControlConfig>(`${ this.baseUrl }/config`)
        .pipe(shareReplay(1));
    }
    return this.config$;
  }

  /** Creates a new remote-control session. */
  createSession(): Observable<SessionCreatedResponse> {
    return this.http.post<SessionCreatedResponse>(`${ this.baseUrl }/sessions`, {});
  }

  /** Returns the full controller URL for QR code generation. */
  getControllerUrl(sessionId: string): Observable<string> {
    return this.getConfig().pipe(
      map(config => {
        const base = config.publicUrl || window.location.origin;
        return `${ base.replace(/\/$/, '') }/remote/${ sessionId }`;
      })
    );
  }

  /** Returns the SignalR hub URL, handling dev proxy and production. */
  getHubUrl(): Observable<string> {
    return this.getConfig().pipe(
      map(config => config.hubEndpoint || '/api/remote-control-hub'),
      catchError(() => of('/api/remote-control-hub'))
    );
  }
}
