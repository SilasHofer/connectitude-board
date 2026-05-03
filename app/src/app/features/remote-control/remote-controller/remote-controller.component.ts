import { Component, ElementRef, OnDestroy, OnInit, signal, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { ConnectionStatus, RemoteSessionService } from '../services/remote-session.service';
import { BoardStateUpdate, LayoutSummary, RemoteCommand, WidgetSummary } from '../models/remote-control.models';
import { AiCommandResponse } from '../../../services/api.service';
import { VoiceInputService } from '../../../services/voice-input.service';
import { AI_PRESET_CATEGORIES, PresetCommand } from '../../../components/ai-presets';
import { ChooseLayout } from '../../../choose-layout/choose-layout';

@Component({
  selector: 'app-remote-controller',
  standalone: true,
  imports: [CommonModule, FormsModule, ChooseLayout],
  templateUrl: './remote-controller.component.html',
  styleUrls: ['./remote-controller.component.scss'],
})
export class RemoteControllerComponent implements OnInit, OnDestroy {
  readonly status = signal<ConnectionStatus>('disconnected');
  readonly boardState = signal<BoardStateUpdate | null>(null);
  readonly errorMessage = signal('');
  readonly sessionId = signal('');
  readonly keyboardVisible = signal(false);
  readonly aiVisible = signal(false);
  readonly aiLoading = signal(false);
  readonly aiResult = signal<AiCommandResponse | null>(null);
  readonly aiExamplesOpen = signal(false);
  readonly aiCategories = AI_PRESET_CATEGORIES;
  readonly isDragging = signal(false);
  readonly showBoardChooser = signal(false);
  readonly showLayouts = signal(true);
  readonly showWidgets = signal(false);

  @ViewChild('keyboardInput') keyboardInputRef!: ElementRef<HTMLInputElement>;

  private subs: Subscription[] = [];
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private boardStateRequestTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly RECONNECT_INTERVAL_MS = 3000;
  private readonly MAX_RECONNECT_ATTEMPTS = 20;

  // ── Throttle (cursor-move ~30fps) ─────────────────────────
  private lastSendTime = 0;
  private readonly THROTTLE_MS = 33;
  private pendingMove: ReturnType<typeof setTimeout> | null = null;
  private pendingDx = 0;
  private pendingDy = 0;

  // ── Relative tracking ──────────────────────────────────────
  private lastTouchPx: { x: number; y: number } | null = null;
  private lastMousePx: { x: number; y: number } | null = null;
  private totalTouchMovePx = 0;

  // ── Tap detection ──────────────────────────────────────────
  private touchStartTime = 0;
  private readonly TAP_MAX_DURATION_MS = 300;
  private readonly TAP_MAX_MOVE_PX = 10;

  // ── Double-tap detection ───────────────────────────────────
  private lastTapTime = 0;
  private readonly DOUBLE_TAP_MAX_MS = 350;

  // ── Long-press (drag start) ────────────────────────────────
  private longPressTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly LONG_PRESS_MS = 550;
  private readonly LONG_PRESS_MAX_MOVE_PX = 8;

  // ── Sensitivity ────────────────────────────────────────────
  // 1.5 = max; 0.5 = slowest (3× slower than max)
  readonly sensitivity = signal(1.5);

  // ── Keyboard text tracking ─────────────────────────────────
  private keyboardText = '';
  aiCommand = '';

  constructor(
    private route: ActivatedRoute,
    private session: RemoteSessionService,
    public voice: VoiceInputService,
  ) {
  }

  ngOnInit(): void {
    const paramSessionId = this.route.snapshot.paramMap.get('sessionId') ?? '';
    this.sessionId.set(paramSessionId);

    this.subs.push(
      this.session.boardState$.subscribe((state) => {
        this.boardState.set(state);
        if (this.boardStateRequestTimer !== null) {
          clearTimeout(this.boardStateRequestTimer);
          this.boardStateRequestTimer = null;
        }
      }),
      this.session.boardDisconnected$.subscribe(() => {
        this.errorMessage.set('Board disconnected. Reconnecting...');
        this.startReconnect(paramSessionId);
      }),
      // Auto-show keyboard when board signals an input was focused
      this.session.boardEvent$.subscribe((evt) => {
        if (evt.type === 'keyboard-focus') {
          this.keyboardVisible.set(true);
          setTimeout(() => this.keyboardInputRef?.nativeElement?.focus(), 50);
        } else if (evt.type === 'ai-result') {
          this.aiLoading.set(false);
          this.aiResult.set((evt.payload as AiCommandResponse) ?? null);
        }
      })
    );

    this.connect(paramSessionId);
  }

  private async connect(sessionId: string): Promise<void> {
    if (!sessionId) {
      this.errorMessage.set('No session ID provided.');
      return;
    }

    this.status.set('connecting');

    try {
      await this.session.connectAsController(sessionId);
      this.status.set('connected');
      this.errorMessage.set('');
      this.stopReconnect();
      this.requestBoardState();
    } catch {
      this.status.set('error');
      this.errorMessage.set('Could not connect to session. It may have expired.');
    }
  }

  private startReconnect(sessionId: string, attempt = 0): void {
    this.stopReconnect();
    if (attempt >= this.MAX_RECONNECT_ATTEMPTS) {
      this.errorMessage.set('Board did not come back. Please re-scan the QR code.');
      return;
    }
    this.reconnectTimer = setTimeout(async () => {
      this.reconnectTimer = null;
      try {
        await this.session.connectAsController(sessionId);
        this.status.set('connected');
        this.errorMessage.set('');
        this.requestBoardState();
      } catch {
        this.startReconnect(sessionId, attempt + 1);
      }
    }, this.RECONNECT_INTERVAL_MS);
  }

  private stopReconnect(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  // ── Navigation & actions ────────────────────────────────────

  navigateTo(layout: LayoutSummary): void {
    this.sendCommand({type: 'navigate', payload: {layoutId: layout.id}});
  }

  navigateToSelectedLayout(layout: { id: string; name: string }): void {
    this.sendCommand({type: 'navigate', payload: {layoutId: layout.id}});
    this.showBoardChooser.set(false);
  }

  triggerAction(action: string): void {
    this.sendCommand({type: 'layout-action', payload: {action}});
  }

  toggleAi(): void {
    const next = !this.aiVisible();
    this.aiVisible.set(next);
    if (next) {
      this.aiResult.set(null);
    } else {
      this.aiExamplesOpen.set(false);
      if (this.voice.recording()) {
        void this.voice.cancel();
      }
    }
  }

  toggleAiExamples(): void {
    this.aiExamplesOpen.set(!this.aiExamplesOpen());
  }

  useAiPreset(preset: PresetCommand): void {
    if (!preset.ready) return;
    this.aiCommand = preset.command;
    this.aiExamplesOpen.set(false);
  }

  async toggleAiVoice(): Promise<void> {
    if (this.voice.transcribing()) return;
    if (this.voice.recording()) {
      const text = await this.voice.stop();
      if (text) {
        this.aiCommand = text;
      }
    } else {
      try {
        await this.voice.start();
      } catch {
        // permission denied / unavailable — ignored, user already sees console error
      }
    }
  }

  submitAiCommand(): void {
    const command = this.aiCommand.trim();
    if (!command || this.aiLoading()) {
      return;
    }

    this.aiLoading.set(true);
    this.aiResult.set(null);
    this.aiExamplesOpen.set(false);
    this.sendCommand({type: 'ai-command', payload: {command}});
  }

  triggerWidgetAction(widget: WidgetSummary, action: string): void {
    this.sendCommand({
      type: 'widget-action',
      payload: {widgetId: widget.id, widgetType: widget.type, action},
    });
  }

  scrollBoard(direction: 'up' | 'down', amount = 250): void {
    this.sendCommand({type: 'scroll', payload: {direction, amount}});
  }

  // ── Keyboard ───────────────────────────────────────────────

  toggleKeyboard(): void {
    const next = !this.keyboardVisible();
    this.keyboardVisible.set(next);
    if (next) {
      this.keyboardText = '';
      setTimeout(() => {
        const el = this.keyboardInputRef?.nativeElement;
        if (el) {
          el.value = '';
          el.focus();
        }
      }, 50);
    } else {
      this.keyboardInputRef?.nativeElement?.blur();
    }
  }

  onKeyboardInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const newText = input.value;
    const prev = this.keyboardText;

    if (newText.length > prev.length) {
      const added = newText.slice(prev.length);
      this.sendCommand({type: 'keyboard-input', payload: {text: added}});
    } else if (newText.length < prev.length) {
      const deleted = prev.length - newText.length;
      this.sendCommand({type: 'keyboard-input', payload: {action: 'backspace', count: deleted}});
    }
    this.keyboardText = newText;
  }

  onKeyboardBlur(): void {
    // User dismissed the keyboard (pressed Done / swiped away)
    this.keyboardVisible.set(false);
  }

  // ── Touch events (phone) ────────────────────────────────────

  onTrackpadTouchStart(event: TouchEvent): void {
    event.preventDefault();

    // Dismiss the soft keyboard if it's open — touching the trackpad
    // should never (re-)open it.
    if (document.activeElement instanceof HTMLInputElement ||
      document.activeElement instanceof HTMLTextAreaElement) {
      (document.activeElement as HTMLElement).blur();
    }
    if (this.keyboardVisible()) {
      this.keyboardVisible.set(false);
    }

    const touch = event.touches[0];
    if (!touch) return;

    this.lastTouchPx = {x: touch.clientX, y: touch.clientY};
    this.totalTouchMovePx = 0;
    this.touchStartTime = Date.now();

    // Start long-press timer for drag initiation
    this.longPressTimer = setTimeout(() => {
      this.longPressTimer = null;
      if (this.totalTouchMovePx < this.LONG_PRESS_MAX_MOVE_PX) {
        this.isDragging.set(true);
        this.sendCommand({type: 'cursor-drag-start', payload: {}});
      }
    }, this.LONG_PRESS_MS);
  }

  onTrackpadTouchMove(event: TouchEvent): void {
    event.preventDefault();
    const touch = event.touches[0];
    if (!touch || !this.lastTouchPx) return;

    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const dxPx = touch.clientX - this.lastTouchPx.x;
    const dyPx = touch.clientY - this.lastTouchPx.y;
    this.totalTouchMovePx += Math.abs(dxPx) + Math.abs(dyPx);

    // Cancel long-press if finger moved too much before timer fired
    if (!this.isDragging() && this.totalTouchMovePx >= this.LONG_PRESS_MAX_MOVE_PX) {
      this.clearLongPress();
    }

    const dx = (dxPx / rect.width) * this.sensitivity();
    const dy = (dyPx / rect.height) * this.sensitivity();

    this.lastTouchPx = {x: touch.clientX, y: touch.clientY};
    this.sendDeltaThrottled(dx, dy);
  }

  onTrackpadTouchEnd(event: TouchEvent): void {
    event.preventDefault();
    this.lastTouchPx = null;
    this.clearLongPress();

    if (this.isDragging()) {
      this.isDragging.set(false);
      this.flushPendingDelta();
      this.sendCommand({type: 'cursor-drag-end', payload: {}});
      return;
    }

    this.flushPendingDelta();

    const elapsed = Date.now() - this.touchStartTime;
    if (elapsed < this.TAP_MAX_DURATION_MS && this.totalTouchMovePx < this.TAP_MAX_MOVE_PX) {
      const now = Date.now();
      if (now - this.lastTapTime < this.DOUBLE_TAP_MAX_MS) {
        this.lastTapTime = 0;
        this.sendCommand({type: 'cursor-double-click', payload: {}});
      } else {
        this.lastTapTime = now;
        this.sendCommand({type: 'cursor-click', payload: {}});
      }
    }
  }

  // ── Mouse events (desktop testing) ─────────────────────────

  onTrackpadMouseDown(event: MouseEvent): void {
    this.lastMousePx = {x: event.clientX, y: event.clientY};
  }

  onTrackpadMouseMove(event: MouseEvent): void {
    if (event.buttons === 0 || !this.lastMousePx) return;

    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const dxPx = event.clientX - this.lastMousePx.x;
    const dyPx = event.clientY - this.lastMousePx.y;

    const dx = (dxPx / rect.width) * this.sensitivity();
    const dy = (dyPx / rect.height) * this.sensitivity();

    this.lastMousePx = {x: event.clientX, y: event.clientY};
    this.sendDeltaThrottled(dx, dy);
  }

  onTrackpadMouseUp(): void {
    this.lastMousePx = null;
    this.flushPendingDelta();
  }

  onTrackpadClick(_event: MouseEvent): void {
    this.sendCommand({type: 'cursor-click', payload: {}});
  }

  // ── Throttled delta sending ─────────────────────────────────

  private sendDeltaThrottled(dx: number, dy: number): void {
    this.pendingDx += dx;
    this.pendingDy += dy;

    const now = Date.now();
    if (now - this.lastSendTime >= this.THROTTLE_MS) {
      this.flushPendingDelta();
    } else if (!this.pendingMove) {
      this.pendingMove = setTimeout(() => {
        this.flushPendingDelta();
      }, this.THROTTLE_MS - (now - this.lastSendTime));
    }
  }

  private flushPendingDelta(): void {
    if (this.pendingMove) {
      clearTimeout(this.pendingMove);
      this.pendingMove = null;
    }
    if (this.pendingDx !== 0 || this.pendingDy !== 0) {
      this.lastSendTime = Date.now();
      this.sendCommand({
        type: 'cursor-move',
        payload: {dx: this.pendingDx, dy: this.pendingDy},
      });
      this.pendingDx = 0;
      this.pendingDy = 0;
    }
  }

  private clearLongPress(): void {
    if (this.longPressTimer !== null) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }

  private requestBoardState(): void {
    this.sendCommand({type: 'request-board-state', payload: {}});

    if (this.boardStateRequestTimer !== null) {
      clearTimeout(this.boardStateRequestTimer);
    }

    this.boardStateRequestTimer = setTimeout(() => {
      if (!this.boardState()) {
        this.sendCommand({type: 'request-board-state', payload: {}});
      }
      this.boardStateRequestTimer = null;
    }, 1200);
  }

  private sendCommand(cmd: RemoteCommand): void {
    this.session.sendCommand(cmd).catch((err) => {
      console.error('Failed to send command', err);
    });
  }

  ngOnDestroy(): void {
    if (this.pendingMove) clearTimeout(this.pendingMove);
    if (this.boardStateRequestTimer) clearTimeout(this.boardStateRequestTimer);
    this.clearLongPress();
    this.stopReconnect();
    this.subs.forEach((s) => s.unsubscribe());
    this.session.disconnect();
  }
}
