import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { Subject, Subscription } from 'rxjs';
import { RemoteSessionService } from './remote-session.service';
import { LayoutActionsService } from '../../../services/layout-actions.service';
import { LayoutRegistryService } from '../../../services/layout-registry.service';
import { GridReferenceService } from '../../../services/grid-reference.service';
import { BoardStateUpdate } from '../models/remote-control.models';
import { RemoteAiCommandService } from './remote-ai-command.service';

/**
 * Board-side handler that translates incoming remote commands into
 * dashboard actions (navigate, save, lock, cursor, drag, scroll, keyboard).
 *
 * Activated when the board has an active remote-control session.
 * Subscribes to RemoteSessionService.remoteCommand$ and dispatches actions.
 */
@Injectable({ providedIn: 'root' })
export class BoardRemoteHandlerService {
  private subs: Subscription[] = [];
  private active = false;
  private lastBoardSnapshot: BoardStateUpdate = {
    availableLayouts: [],
    widgets: [],
  };

  // Accumulated cursor position (0–1 range), starts at center of screen
  private cursorX = 0.5;
  private cursorY = 0.5;

  // Drag state — uses GridStack API directly (no synthetic pointer events)
  private isDragging = false;
  private draggedEl: HTMLElement | null = null;
  private dragOffsetPx = {x: 0, y: 0};
  private lastDragGridX = -1;
  private lastDragGridY = -1;

  // Resize state — activated when drag starts near the SE resize handle
  private isResizing = false;
  private resizeStartVp = {x: 0, y: 0};
  private resizeStartGridW = 0;
  private resizeStartGridH = 0;
  private lastResizeGridW = -1;
  private lastResizeGridH = -1;
  private readonly RESIZE_HANDLE_PX = 28;

  // GridStack grid config (must match dashboard-gridstack.ts init options)
  private readonly GRID_COLS = 20;
  private readonly CELL_HEIGHT_PX = 55;
  private readonly CELL_MARGIN_PX = 16;

  readonly cursorPosition$ = new Subject<{ x: number; y: number }>();
  readonly cursorClick$ = new Subject<{ x: number; y: number }>();

  constructor(
    private session: RemoteSessionService,
    private actions: LayoutActionsService,
    private registry: LayoutRegistryService,
    private router: Router,
    private gridRef: GridReferenceService,
    private remoteAiCommands: RemoteAiCommandService
  ) {
  }

  /** Start listening for remote commands. Call after board connects to a session. */
  start(): void {
    if (this.active) return;
    this.active = true;

    this.subs.push(
      this.session.remoteCommand$.subscribe((cmd) => {
        switch (cmd.type) {
          case 'request-board-state':
            this.sendBoardState();
            break;
          case 'navigate':
            this.handleNavigate(cmd.payload);
            break;
          case 'layout-action':
            this.handleLayoutAction(cmd.payload);
            break;
          case 'ai-command':
            this.handleAiCommand(cmd.payload);
            break;
          case 'widget-action':
            this.handleWidgetAction(cmd.payload);
            break;
          case 'cursor-move':
            this.handleCursorMove(cmd.payload);
            break;
          case 'cursor-click':
            this.handleCursorClick(cmd.payload);
            break;
          case 'cursor-double-click':
            this.handleCursorDoubleClick(cmd.payload);
            break;
          case 'cursor-drag-start':
            this.handleCursorDragStart(cmd.payload);
            break;
          case 'cursor-drag-end':
            this.handleCursorDragEnd(cmd.payload);
            break;
          case 'scroll':
            this.handleScroll(cmd.payload);
            break;
          case 'keyboard-input':
            this.handleKeyboardInput(cmd.payload);
            break;
        }
      }),
      // Send initial state when controller connects
      this.session.controllerConnected$.subscribe(() => {
        this.sendBoardState();
      })
    );
  }

  /** Stop listening. */
  stop(): void {
    this.subs.forEach((s) => s.unsubscribe());
    this.subs = [];
    this.active = false;
  }

  /** Send current board state to the controller. */
  sendBoardState(snapshot?: Partial<BoardStateUpdate> | string): void {
    const snapshotUpdate: Partial<BoardStateUpdate> =
      typeof snapshot === 'string'
        ? {currentLayoutId: snapshot, currentLayoutName: this.getLayoutName(snapshot), isLoadingLayout: true, widgets: []}
        : snapshot ?? {};

    const layouts = this.registry.layoutIds();
    const state: BoardStateUpdate = {
      currentLayoutId: snapshotUpdate.currentLayoutId ?? this.lastBoardSnapshot.currentLayoutId,
      currentLayoutName: snapshotUpdate.currentLayoutName
        ?? this.getLayoutName(snapshotUpdate.currentLayoutId ?? this.lastBoardSnapshot.currentLayoutId)
        ?? this.lastBoardSnapshot.currentLayoutName,
      availableLayouts: snapshotUpdate.availableLayouts ?? layouts.map((l) => ({
        id: l.id,
        name: l.name,
      })),
      isLoadingLayout: snapshotUpdate.isLoadingLayout ?? this.lastBoardSnapshot.isLoadingLayout ?? false,
      widgets: snapshotUpdate.widgets ?? this.lastBoardSnapshot.widgets ?? [],
    };

    this.lastBoardSnapshot = state;

    this.session.sendBoardState(state).catch(() => {
    });
  }

  private getLayoutName(layoutId?: string): string | undefined {
    if (!layoutId) {
      return undefined;
    }

    return this.registry.layoutIds().find(layout => layout.id === layoutId)?.name;
  }

  private handleNavigate(payload?: Record<string, unknown>): void {
    const layoutId = payload?.['layoutId'] as string;
    if (layoutId) {
      this.router.navigate(['/dashboard', layoutId]);
      this.sendBoardState(layoutId);
    }
  }

  private handleLayoutAction(payload?: Record<string, unknown>): void {
    const action = payload?.['action'] as string;
    switch (action) {
      case 'save':
        this.actions.triggerSave();
        break;
      case 'lock':
        this.actions.triggerLock();
        break;
      case 'refresh':
        window.location.reload();
        break;
    }
  }

  private handleAiCommand(payload?: Record<string, unknown>): void {
    const command = payload?.['command'];
    if (typeof command !== 'string') {
      return;
    }

    this.remoteAiCommands.execute(command)
      .then((response) => this.session.sendBoardEvent('ai-result', response))
      .catch((err) => this.session.sendBoardEvent('ai-result', {
        message: err?.error?.message || err?.message || 'AI request failed.',
        success: false,
        requiresClarification: false,
        actions: [],
      }))
      .catch(() => {});
  }

  private handleCursorMove(payload?: Record<string, unknown>): void {
    const dx = payload?.['dx'] as number;
    const dy = payload?.['dy'] as number;
    if (typeof dx === 'number' && typeof dy === 'number') {
      this.cursorX = Math.min(1, Math.max(0, this.cursorX + dx));
      this.cursorY = Math.min(1, Math.max(0, this.cursorY + dy));
      this.cursorPosition$.next({x: this.cursorX, y: this.cursorY});

      // While resizing, resize the widget; while dragging, move it
      if (this.isResizing && this.draggedEl) {
        this.resizeDraggedWidget();
      } else if (this.isDragging && this.draggedEl) {
        this.moveDraggedWidget();
      }
    }
  }

  /** Convert current cursor viewport position to a grid cell and move the dragged widget there. */
  private moveDraggedWidget(): void {
    const grid = this.gridRef.getGrid();
    if (!grid || !this.draggedEl) return;

    const gridEl = document.querySelector('.grid-stack') as HTMLElement | null;
    if (!gridEl) return;

    const gridRect = gridEl.getBoundingClientRect();
    const vpX = this.cursorX * window.innerWidth;
    const vpY = this.cursorY * window.innerHeight;

    // Where the top-left corner of the widget should land (viewport coords)
    const targetX = vpX - this.dragOffsetPx.x;
    const targetY = vpY - this.dragOffsetPx.y;

    // Position relative to grid element (viewport-relative — works with any scroll offset)
    const relX = targetX - gridRect.left;
    const relY = targetY - gridRect.top;

    const colPx = gridEl.offsetWidth / this.GRID_COLS;
    // GridStack places rows at: top = y * (cellHeight + margin)
    const rowPx = this.CELL_HEIGHT_PX + this.CELL_MARGIN_PX;

    const gridX = Math.max(0, Math.min(this.GRID_COLS - 1, Math.round(relX / colPx)));
    const gridY = Math.max(0, Math.round(relY / rowPx));

    if (gridX !== this.lastDragGridX || gridY !== this.lastDragGridY) {
      this.lastDragGridX = gridX;
      this.lastDragGridY = gridY;
      grid.update(this.draggedEl, {x: gridX, y: gridY});
    }
  }

  /** Convert cursor movement into a new grid width/height for the widget being resized. */
  private resizeDraggedWidget(): void {
    const grid = this.gridRef.getGrid();
    if (!grid || !this.draggedEl) return;

    const gridEl = document.querySelector('.grid-stack') as HTMLElement | null;
    if (!gridEl) return;

    const vpX = this.cursorX * window.innerWidth;
    const vpY = this.cursorY * window.innerHeight;

    // How far the cursor moved from where the resize started (pixels)
    const deltaX = vpX - this.resizeStartVp.x;
    const deltaY = vpY - this.resizeStartVp.y;

    const colPx = gridEl.offsetWidth / this.GRID_COLS;
    const rowPx = this.CELL_HEIGHT_PX + this.CELL_MARGIN_PX;

    const newW = Math.max(1, Math.round(this.resizeStartGridW + deltaX / colPx));
    const newH = Math.max(1, Math.round(this.resizeStartGridH + deltaY / rowPx));

    if (newW !== this.lastResizeGridW || newH !== this.lastResizeGridH) {
      this.lastResizeGridW = newW;
      this.lastResizeGridH = newH;
      grid.update(this.draggedEl, {w: newW, h: newH});
    }
  }

  private handleCursorClick(_payload?: Record<string, unknown>): void {
    const {cursorX: x, cursorY: y} = this;
    this.cursorClick$.next({x, y});

    const vpX = x * window.innerWidth;
    const vpY = y * window.innerHeight;
    const raw = document.elementFromPoint(vpX, vpY);
    if (!raw) return;

    // Walk up from SVG elements to the nearest HTMLElement
    const el = raw instanceof HTMLElement
      ? raw
      : (raw.closest?.('*') as HTMLElement | null) ?? (raw.parentElement as HTMLElement | null);
    if (!el) return;

    // Dispatch a full mouse event sequence so PrimeNG components react properly
    const eventInit: MouseEventInit = {
      bubbles: true,
      cancelable: true,
      clientX: vpX,
      clientY: vpY,
      view: window,
    };
    el.dispatchEvent(new PointerEvent('pointerdown', {...eventInit, pointerId: 1}));
    el.dispatchEvent(new MouseEvent('mousedown', eventInit));
    el.dispatchEvent(new PointerEvent('pointerup', {...eventInit, pointerId: 1}));
    el.dispatchEvent(new MouseEvent('mouseup', eventInit));
    el.dispatchEvent(new MouseEvent('click', eventInit));

    // Focus the element (or the nearest focusable ancestor) for form inputs
    const focusable = el.closest<HTMLElement>('input, textarea, select, button, [tabindex]');
    if (focusable && typeof focusable.focus === 'function') {
      focusable.focus();
    }

    // If the clicked element is or contains a text input, tell the controller
    setTimeout(() => {
      const focused = document.activeElement;
      if (
        focused instanceof HTMLInputElement ||
        focused instanceof HTMLTextAreaElement
      ) {
        this.session.sendBoardEvent('keyboard-focus').catch(() => {
        });
      }
    }, 50);
  }

  private handleCursorDoubleClick(_payload?: Record<string, unknown>): void {
    const vpX = this.cursorX * window.innerWidth;
    const vpY = this.cursorY * window.innerHeight;
    const el = document.elementFromPoint(vpX, vpY);
    if (el && el instanceof HTMLElement) {
      el.dispatchEvent(
        new MouseEvent('dblclick', {
          bubbles: true,
          cancelable: true,
          clientX: vpX,
          clientY: vpY,
        })
      );
    }
  }

  private handleCursorDragStart(_payload?: Record<string, unknown>): void {
    const grid = this.gridRef.getGrid();
    if (!grid || grid.opts.staticGrid) return; // Can't drag in locked/production mode

    const vpX = this.cursorX * window.innerWidth;
    const vpY = this.cursorY * window.innerHeight;
    const raw = document.elementFromPoint(vpX, vpY) as HTMLElement | null;
    if (!raw) return;

    const gridItem = raw.closest('.grid-stack-item') as HTMLElement | null;
    if (!gridItem) return;

    this.draggedEl = gridItem;

    // Detect resize: check if the cursor is on/near the SE resize handle.
    // Method 1: cursor is directly over the handle element
    const onResizeHandle = !!raw.closest('.ui-resizable-se');
    // Method 2: cursor is near the bottom-right corner of the visible content area
    const content = gridItem.querySelector('.grid-stack-item-content') as HTMLElement | null;
    const contentRect = content ? content.getBoundingClientRect() : gridItem.getBoundingClientRect();
    const distFromRight = contentRect.right - vpX;
    const distFromBottom = contentRect.bottom - vpY;
    const nearResizeCorner =
      distFromRight >= 0 && distFromRight <= this.RESIZE_HANDLE_PX &&
      distFromBottom >= 0 && distFromBottom <= this.RESIZE_HANDLE_PX;

    if (onResizeHandle || nearResizeCorner) {
      // Start a RESIZE operation
      this.isResizing = true;
      this.isDragging = false;
      this.resizeStartVp = {x: vpX, y: vpY};

      // Read current grid w/h from the element's gs attributes
      const currentW = parseInt(gridItem.getAttribute('gs-w') || '1', 10);
      const currentH = parseInt(gridItem.getAttribute('gs-h') || '1', 10);
      this.resizeStartGridW = currentW;
      this.resizeStartGridH = currentH;
      this.lastResizeGridW = -1;
      this.lastResizeGridH = -1;

      gridItem.classList.add('rc-dragging');
    } else {
      // Start a MOVE operation
      this.isDragging = true;
      this.isResizing = false;
      const widgetRect = gridItem.getBoundingClientRect();
      this.dragOffsetPx = {x: vpX - widgetRect.left, y: vpY - widgetRect.top};
      this.lastDragGridX = -1;
      this.lastDragGridY = -1;

      gridItem.classList.add('rc-dragging');

      // Immediately snap widget to cursor position
      this.moveDraggedWidget();
    }
  }

  private handleCursorDragEnd(_payload?: Record<string, unknown>): void {
    if (!this.isDragging && !this.isResizing) return;
    this.isDragging = false;
    this.isResizing = false;

    if (this.draggedEl) {
      this.draggedEl.classList.remove('rc-dragging');
      this.draggedEl = null;
    }
    this.lastDragGridX = -1;
    this.lastDragGridY = -1;
    this.lastResizeGridW = -1;
    this.lastResizeGridH = -1;
  }

  private handleScroll(payload?: Record<string, unknown>): void {
    const direction = payload?.['direction'] as string;
    const amount = (payload?.['amount'] as number) ?? 200;
    const target =
      document.querySelector<HTMLElement>('.page-content')
      ?? document.querySelector<HTMLElement>('.dashboard-content')
      ?? document.querySelector<HTMLElement>('main')
      ?? document.scrollingElement
      ?? document.documentElement;

    if (direction === 'up') {
      target.scrollBy({top: -amount, behavior: 'smooth'});
    } else if (direction === 'down') {
      target.scrollBy({top: amount, behavior: 'smooth'});
    } else if (direction === 'left') {
      target.scrollBy({left: -amount, behavior: 'smooth'});
    } else if (direction === 'right') {
      target.scrollBy({left: amount, behavior: 'smooth'});
    }
  }

  private handleKeyboardInput(payload?: Record<string, unknown>): void {
    const text = payload?.['text'] as string | undefined;
    const action = payload?.['action'] as string | undefined;
    const count = (payload?.['count'] as number) ?? 1;

    const el = document.activeElement as HTMLInputElement | HTMLTextAreaElement | null;
    if (!el || !('value' in el)) return;

    if (action === 'backspace') {
      el.value = el.value.slice(0, -count);
    } else if (text) {
      el.value += text;
    }

    el.dispatchEvent(new Event('input', {bubbles: true}));
    el.dispatchEvent(new Event('change', {bubbles: true}));
  }

  private handleWidgetAction(payload?: Record<string, unknown>): void {
    const widgetId = payload?.['widgetId'] as string;
    if (widgetId) {
      const el = document.getElementById(widgetId);
      if (el) {
        el.scrollIntoView({behavior: 'smooth', block: 'center'});
        el.classList.add('rc-highlight');
        setTimeout(() => el.classList.remove('rc-highlight'), 2000);
        this.session.sendBoardEvent('widget-focus-result', {widgetId, success: true}).catch(() => {});
      } else {
        this.session.sendBoardEvent('widget-focus-result', {widgetId, success: false}).catch(() => {});
      }
    }
  }
}
