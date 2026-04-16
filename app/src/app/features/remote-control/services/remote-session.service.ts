import { Injectable, signal } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { Subject } from 'rxjs';
import { BoardEvent, BoardStateUpdate, RemoteCommand } from '../models/remote-control.models';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

/**
 * Manages the SignalR connection for a remote-control session.
 * Used by both the board-side (QR overlay / dashboard) and the mobile controller page.
 */
@Injectable({ providedIn: 'root' })
export class RemoteSessionService {
  private connection?: signalR.HubConnection;
  private _sessionId = '';
  private _role: 'board' | 'controller' | null = null;

  /** Reactive state */
  readonly status = signal<ConnectionStatus>('disconnected');
  readonly controllerConnected = signal(false);
  readonly boardConnected = signal(false);

  /** Streams for incoming messages */
  readonly boardState$ = new Subject<BoardStateUpdate>();
  readonly remoteCommand$ = new Subject<RemoteCommand>();
  readonly boardEvent$ = new Subject<BoardEvent>();
  readonly controllerConnected$ = new Subject<void>();
  readonly controllerDisconnected$ = new Subject<void>();
  readonly boardDisconnected$ = new Subject<void>();

  get sessionId(): string {
    return this._sessionId;
  }

  constructor() {
  }

  /** Connect as the board display. */
  async connectAsBoard(sessionId: string): Promise<void> {
    if (
      this._role === 'board' &&
      this._sessionId === sessionId &&
      (this.status() === 'connecting' || this.status() === 'connected')
    ) {
      return;
    }

    this._sessionId = sessionId;
    this._role = 'board';

    try {
      await this.buildConnection();

      this.connection!.on('ControllerConnected', () => {
        this.controllerConnected.set(true);
        this.controllerConnected$.next();
      });

      this.connection!.on('ControllerDisconnected', () => {
        this.controllerConnected.set(false);
        this.controllerDisconnected$.next();
      });

      this.connection!.on('RemoteCommand', (cmd: RemoteCommand) => {
        this.remoteCommand$.next(cmd);
      });

      await this.connection!.start();
      this.status.set('connected');
      await this.connection!.invoke('JoinAsBoard', sessionId);

    } catch (error) {
      this.status.set('error');
      this._sessionId = '';
      this._role = null;
      this.controllerConnected.set(false);
      throw error;
    }
  }

  /** Connect as the mobile controller. */
  async connectAsController(sessionId: string): Promise<void> {
    if (
      this._role === 'controller' &&
      this._sessionId === sessionId &&
      (this.status() === 'connecting' || this.status() === 'connected')
    ) {
      return;
    }

    this._sessionId = sessionId;
    this._role = 'controller';

    try {
      await this.buildConnection();

      this.connection!.on('BoardState', (state: BoardStateUpdate) => {
        this.boardState$.next(state);
      });

      this.connection!.on('BoardDisconnected', () => {
        this.boardConnected.set(false);
        this.boardDisconnected$.next();
      });

      this.connection!.on('BoardEvent', (evt: BoardEvent) => {
        this.boardEvent$.next(evt);
      });

      await this.connection!.start();
      this.status.set('connected');
      this.boardConnected.set(true);
      await this.connection!.invoke('JoinAsController', sessionId);
    } catch (error) {
      this.status.set('error');
      this._sessionId = '';
      this._role = null;
      this.boardConnected.set(false);
      throw error;
    }
  }

  /** Board sends an event to the controller (e.g. keyboard-focus). */
  async sendBoardEvent(eventType: string, payload?: unknown): Promise<void> {
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      await this.connection.invoke('SendBoardEvent', eventType, payload ?? null);
    }
  }

  /** Board sends its current state snapshot to the controller. */
  async sendBoardState(state: BoardStateUpdate): Promise<void> {
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      await this.connection.invoke('SendBoardState', state);
    }
  }

  /** Controller sends a command to the board. */
  async sendCommand(command: RemoteCommand): Promise<void> {
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      await this.connection.invoke('SendCommand', command);
    }
  }

  /** Disconnect and clean up. */
  async disconnect(): Promise<void> {
    if (this.connection) {
      await this.connection.stop();
      this.connection = undefined;
    }
    this.status.set('disconnected');
    this.controllerConnected.set(false);
    this.boardConnected.set(false);
    this._sessionId = '';
    this._role = null;
  }

  private async buildConnection(): Promise<void> {
    if (this.connection) {
      await this.connection.stop();
    }

    this.status.set('connecting');

    // In dev the proxy rewrites /api/* to the backend; in prod it's same-origin
    const hubUrl = '/api/remote-control-hub';

    this.connection = new signalR.HubConnectionBuilder()
      .withUrl(hubUrl)
      .withAutomaticReconnect()
      .build();

    this.connection.onclose(() => {
      this.status.set('disconnected');
    });

    this.connection.onreconnecting(() => {
      this.status.set('connecting');
    });

    this.connection.onreconnected(() => {
      this.status.set('connected');
      // Re-join after reconnect with the correct role
      if (this._sessionId && this._role) {
        const method = this._role === 'board' ? 'JoinAsBoard' : 'JoinAsController';
        this.connection!.invoke(method, this._sessionId).catch(() => {
        });
      }
    });

    this.connection.on('Error', (msg: string) => {
      console.error('[RemoteSession] Hub error:', msg);
      this.status.set('error');
    });
  }
}
