import { Injectable, OnDestroy } from '@angular/core';
import * as signalR from '@microsoft/signalr';

export interface WidgetUpdateEvent {
  widgetType: string;
  widgetId?: string;
  data?: unknown;
}

@Injectable()
export class WidgetLiveUpdatesService implements OnDestroy {
  private connection?: signalR.HubConnection;
  private boardId = '';
  private widgetId = '';
  private widgetType = '';
  private onUpdate: ((payload: unknown) => void) | null = null;

  async connectForWidget(options: {
    boardId: string;
    widgetId: string;
    widgetType: string;
    onUpdate: (payload: unknown) => void;
  }): Promise<void> {
    this.boardId = options.boardId;
    this.widgetId = options.widgetId;
    this.widgetType = options.widgetType;
    this.onUpdate = options.onUpdate;

    if (!this.connection) {
      this.connection = new signalR.HubConnectionBuilder()
        .withUrl('/api/remote-control-hub')
        .withAutomaticReconnect([0, 2000, 5000, 10000])
        .build();

      this.connection.on('WidgetUpdated', (event: WidgetUpdateEvent) => {
        if (!event || event.widgetType !== this.widgetType) return;
        if (event.widgetId && event.widgetId !== this.widgetId) return;
        this.onUpdate?.(event.data ?? {});
      });

      this.connection.onreconnected(async () => {
        await this.joinWidgetScope();
      });
    }

    if (this.connection.state !== signalR.HubConnectionState.Connected) {
      await this.connection.start();
    }

    await this.joinWidgetScope();
  }

  async disconnect(): Promise<void> {
    if (!this.connection) return;
    try {
      if (this.connection.state === signalR.HubConnectionState.Connected) {
        await this.connection.invoke('LeaveScopedUpdates', 'widget', this.boardId, this.widgetId);
      }
    } catch {
      // Ignore leave errors during teardown.
    }

    await this.connection.stop();
    this.connection = undefined;
    this.onUpdate = null;
  }

  ngOnDestroy(): void {
    this.disconnect().catch(() => {});
  }

  private async joinWidgetScope(): Promise<void> {
    if (!this.connection || this.connection.state !== signalR.HubConnectionState.Connected) return;
    await this.connection.invoke('JoinScopedUpdates', 'widget', this.boardId, this.widgetId);
  }
}