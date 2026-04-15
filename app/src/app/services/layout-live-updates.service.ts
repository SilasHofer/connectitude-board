import { Injectable, OnDestroy } from '@angular/core';
import * as signalR from '@microsoft/signalr';

@Injectable()
export class LayoutLiveUpdatesService implements OnDestroy {
  private connection?: signalR.HubConnection;
  private layoutId = '';
  private onUpdate: ((layout: unknown) => void) | null = null;

  async init(layoutId: string, onUpdate: (layout: unknown) => void): Promise<void> {
    // Disconnect from any previously watched layout before switching
    if (this.connection && this.connection.state === signalR.HubConnectionState.Connected && this.layoutId) {
      try {
        await this.connection.invoke('LeaveScopedUpdates', 'board', this.layoutId, null);
      } catch {
        // Ignore leave errors during switch.
      }
    }

    this.layoutId = layoutId;
    this.onUpdate = onUpdate;

    if (!this.connection) {
      this.connection = new signalR.HubConnectionBuilder()
        .withUrl('/api/remote-control-hub')
        .withAutomaticReconnect([0, 2000, 5000, 10000])
        .build();

      this.connection.on('LayoutUpdated', (layout: unknown) => {
        this.onUpdate?.(layout);
      });

      this.connection.onreconnected(async () => {
        await this.joinBoardScope();
      });
    }

    if (this.connection.state !== signalR.HubConnectionState.Connected) {
      await this.connection.start();
    }

    await this.joinBoardScope();
  }

  async disconnect(): Promise<void> {
    if (!this.connection) return;
    try {
      if (this.connection.state === signalR.HubConnectionState.Connected && this.layoutId) {
        await this.connection.invoke('LeaveScopedUpdates', 'board', this.layoutId, null);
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

  private async joinBoardScope(): Promise<void> {
    if (!this.connection || this.connection.state !== signalR.HubConnectionState.Connected) return;
    await this.connection.invoke('JoinScopedUpdates', 'board', this.layoutId, null);
  }
}
