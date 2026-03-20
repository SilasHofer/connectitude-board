import {
  Component,
  EventEmitter,
  OnDestroy,
  OnInit,
  Output,
  signal,
  ElementRef,
  ViewChild,
  AfterViewInit,
  ChangeDetectorRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import * as QRCode from 'qrcode';
import { Subscription } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { RemoteControlConfigService } from '../services/remote-control-config.service';
import { RemoteSessionService } from '../services/remote-session.service';

@Component({
  selector: 'app-qr-overlay',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './qr-overlay.component.html',
  styleUrls: ['./qr-overlay.component.scss'],
})
export class QrOverlayComponent implements OnInit, AfterViewInit, OnDestroy {
  @Output() closed = new EventEmitter<void>();
  @ViewChild('qrCanvas') qrCanvas!: ElementRef<HTMLCanvasElement>;

  readonly sessionId = signal('');
  readonly controllerUrl = signal('');
  readonly isLoading = signal(true);
  readonly controllerConnected = signal(false);
  readonly errorMessage = signal('');

  private subs: Subscription[] = [];

  constructor(
    private configService: RemoteControlConfigService,
    private sessionService: RemoteSessionService,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.subs.push(
      this.sessionService.controllerConnected$.subscribe(() => {
        this.controllerConnected.set(true);
      }),
      this.sessionService.controllerDisconnected$.subscribe(() => {
        this.controllerConnected.set(false);
      })
    );
  }

  ngAfterViewInit(): void {
    this.initSession();
  }

  close(): void {
    this.closed.emit();
  }

  private initSession(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    // If the board already has an active session (e.g. after refresh), reuse it
    const existingId = this.sessionService.getSavedSessionId();
    if (existingId && this.sessionService.sessionId === existingId) {
      // Already connected — just render the QR code for the existing session
      this.sessionId.set(existingId);
      const sub = this.configService.getControllerUrl(existingId).subscribe({
        next: async (fullUrl) => {
          this.controllerUrl.set(fullUrl);
          this.isLoading.set(false);
          this.cdr.detectChanges();
          await this.renderQr(fullUrl);
        },
        error: () => {
          this.isLoading.set(false);
          this.errorMessage.set('Failed to build controller URL.');
        },
      });
      this.subs.push(sub);
      return;
    }

    const sub = this.configService
      .createSession()
      .pipe(
        switchMap((res) => {
          this.sessionId.set(res.sessionId);

          // Build the full URL for the QR code
          return this.configService.getControllerUrl(res.sessionId);
        })
      )
      .subscribe({
        next: async (fullUrl) => {
          this.controllerUrl.set(fullUrl);
          this.isLoading.set(false);
          this.cdr.detectChanges(); // flush DOM so #qrCanvas is available

          await this.renderQr(fullUrl);

          // Connect the board side to the session
          try {
            await this.sessionService.connectAsBoard(this.sessionId());
          } catch (err) {
            this.errorMessage.set('Failed to connect. Please try again.');
            console.error('Board SignalR connection failed', err);
          }
        },
        error: (err) => {
          this.isLoading.set(false);
          this.errorMessage.set('Failed to create session.');
          console.error('Session creation failed', err);
        },
      });

    this.subs.push(sub);
  }

  private async renderQr(url: string): Promise<void> {
    try {
      const panelWidth = (this.qrCanvas.nativeElement.closest('.qr-panel') as HTMLElement)?.clientWidth ?? 180;
      const qrSize = Math.max(140, panelWidth - 32);
      await QRCode.toCanvas(this.qrCanvas.nativeElement, url, {
        width: qrSize,
        margin: 1,
        color: { dark: '#000000', light: '#ffffff' },
      });
    } catch (err) {
      console.error('QR code generation failed', err);
    }
  }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
    // Don't disconnect here — keep the board session alive
    // The board-side handler in the dashboard listens for commands
  }
}
