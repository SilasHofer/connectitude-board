import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fromEvent } from 'rxjs';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AiCommandResponse } from '../../services/api.service';
import { VoiceInputService } from '../../services/voice-input.service';
import { QrOverlayStateService } from '../../services/qr-overlay-state.service';
import { AI_PRESET_CATEGORIES, PresetCommand } from '../ai-presets';

type WidgetMode = 'resting' | 'picker' | 'voice' | 'text' | 'examples';

const TOAST_DURATION_MS = 7000;
// Keep in sync with the toast-pop-out keyframe in the SCSS.
const TOAST_EXIT_MS = 280;
// Target velocity while the AI is thinking. 0.32 deg/ms ≈ one full rotation per 1.1s.
const SPIN_TARGET_VELOCITY = 0.32;
// Exponential decay: velocity halves every ~450ms once loading flips false.
const SPIN_DECAY_HALF_LIFE_MS = 450;
// Velocity below this is treated as stopped — prevents the RAF loop from running forever.
const SPIN_STOP_THRESHOLD = 0.003;

@Component({
  selector: 'app-ai-floating-widget',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './ai-floating-widget.html',
  styleUrl: './ai-floating-widget.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AiFloatingWidgetComponent implements OnInit, OnChanges, OnDestroy {
  @Input() enabled = true;
  @Input() loading = false;
  @Input() lastResponse: AiCommandResponse | null = null;
  @Output() commandSubmitted = new EventEmitter<string>();
  @Output() dismissed = new EventEmitter<void>();

  readonly mode = signal<WidgetMode>('resting');
  readonly command = signal('');
  readonly lastTranscript = signal('');
  readonly toastVisible = signal(false);
  readonly toastLeaving = signal(false);
  readonly categories = AI_PRESET_CATEGORIES;

  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private toastLeaveTimer: ReturnType<typeof setTimeout> | null = null;

  private spinAngle = 0;
  private spinVelocity = 0;
  private spinRaf: number | null = null;
  private spinLastTs = 0;

  constructor(
    public voice: VoiceInputService,
    public qrOverlay: QrOverlayStateService,
    private host: ElementRef<HTMLElement>,
    private destroyRef: DestroyRef,
  ) {}

  ngOnInit(): void {
    fromEvent<MouseEvent>(document, 'click')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(event => {
        if (this.mode() === 'resting') return;
        const target = event.target as Node;
        if (this.host.nativeElement.contains(target)) return;
        if (this.voice.recording() || this.voice.transcribing()) return;
        this.mode.set('resting');
      });
  }

  get commandModel(): string { return this.command(); }
  set commandModel(v: string) { this.command.set(v); }

  expand(): void {
    if (!this.enabled) return;
    this.mode.set('picker');
    this.lastTranscript.set('');
  }

  collapse(): void {
    if (this.voice.recording()) {
      void this.voice.cancel();
    }
    this.mode.set('resting');
  }

  chooseMode(next: Exclude<WidgetMode, 'resting' | 'picker'>): void {
    this.mode.set(next);
    if (next === 'voice') {
      this.lastTranscript.set('');
    }
  }

  async toggleVoice(): Promise<void> {
    if (this.voice.recording()) {
      const text = await this.voice.stop();
      if (text) {
        // Route transcribed text into the text tab so the user can review
        // and optionally edit it before hitting Send themselves.
        this.command.set(text);
        this.lastTranscript.set('');
        this.mode.set('text');
      } else {
        this.mode.set('picker');
      }
    } else {
      try {
        await this.voice.start();
      } catch {
        this.mode.set('picker');
      }
    }
  }

  submit(): void {
    const cmd = this.command().trim();
    if (!cmd || !this.enabled || this.loading) return;
    this.commandSubmitted.emit(cmd);
    this.command.set('');
    this.mode.set('resting');
  }

  usePreset(p: PresetCommand): void {
    if (!p.ready) return;
    this.command.set(p.command);
    this.mode.set('text');
  }

  onDismiss(): void {
    this.clearToastTimer();
    this.toastVisible.set(false);
    this.toastLeaving.set(false);
    this.clearToastLeaveTimer();
    this.dismissed.emit();
  }

  dismissToast(event?: Event): void {
    event?.stopPropagation();
    this.beginToastLeave();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['lastResponse']) {
      const next = changes['lastResponse'].currentValue as AiCommandResponse | null;
      if (next && !changes['lastResponse'].firstChange) {
        // New response cancels any in-flight exit animation
        this.clearToastLeaveTimer();
        this.toastLeaving.set(false);
        this.toastVisible.set(true);
        this.clearToastTimer();
        this.toastTimer = setTimeout(() => this.beginToastLeave(), TOAST_DURATION_MS);
      } else if (!next) {
        this.clearToastTimer();
        this.clearToastLeaveTimer();
        this.toastLeaving.set(false);
        this.toastVisible.set(false);
      }
    }

    if (changes['loading'] && changes['loading'].currentValue === true) {
      this.spinVelocity = SPIN_TARGET_VELOCITY;
      this.startSpinLoop();
    }
  }

  ngOnDestroy(): void {
    this.clearToastTimer();
    this.clearToastLeaveTimer();
    if (this.spinRaf !== null) {
      cancelAnimationFrame(this.spinRaf);
      this.spinRaf = null;
    }
  }

  private clearToastTimer(): void {
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
  }

  private clearToastLeaveTimer(): void {
    if (this.toastLeaveTimer) {
      clearTimeout(this.toastLeaveTimer);
      this.toastLeaveTimer = null;
    }
  }

  private beginToastLeave(): void {
    if (!this.toastVisible()) return;
    this.clearToastTimer();
    this.clearToastLeaveTimer();
    this.toastLeaving.set(true);
    this.toastLeaveTimer = setTimeout(() => {
      this.toastVisible.set(false);
      this.toastLeaving.set(false);
      this.toastLeaveTimer = null;
    }, TOAST_EXIT_MS);
  }

  private startSpinLoop(): void {
    if (this.spinRaf !== null) return;
    this.spinLastTs = 0;
    const tick = (ts: number) => {
      if (this.spinLastTs === 0) this.spinLastTs = ts;
      const dt = Math.min(50, ts - this.spinLastTs);
      this.spinLastTs = ts;

      if (!this.loading && this.spinVelocity > 0) {
        this.spinVelocity *= Math.pow(0.5, dt / SPIN_DECAY_HALF_LIFE_MS);
        if (this.spinVelocity < SPIN_STOP_THRESHOLD) this.spinVelocity = 0;
      }

      this.spinAngle = (this.spinAngle + this.spinVelocity * dt) % 360;
      const circleEl = this.host.nativeElement.querySelector<HTMLElement>('.widget-circle');
      if (circleEl) {
        circleEl.style.setProperty('--spin-angle', `${this.spinAngle.toFixed(2)}deg`);
      }

      if (this.loading || this.spinVelocity > 0) {
        this.spinRaf = requestAnimationFrame(tick);
      } else {
        this.spinRaf = null;
      }
    };
    this.spinRaf = requestAnimationFrame(tick);
  }

}
