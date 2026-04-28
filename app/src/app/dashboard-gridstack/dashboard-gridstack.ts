import { CommonModule } from '@angular/common';
import { AfterViewInit, ChangeDetectorRef, Component, DestroyRef, OnDestroy, Type, ViewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { GridStack, GridStackNode } from 'gridstack';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { SkeletonModule } from 'primeng/skeleton';
import { forkJoin, Observable, of, Subscription, throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { AiFloatingWidgetComponent } from '../components/ai-floating-widget/ai-floating-widget';
import { WarningPopup } from '../components/warning-popup/warning-popup';
import { RemoteAiCommandService } from '../features/remote-control/services/remote-ai-command.service';
import { AiCommandResponse, ApiService, LayoutDto, LayoutWidgetDto, WidgetCalendarDataBatchDto } from '../services/api.service';
import { GridReferenceService } from '../services/grid-reference.service';
import { LayoutActionsService } from '../services/layout-actions.service';
import { LayoutLiveUpdatesService } from '../services/layout-live-updates.service';
import { LayoutRegistryService } from '../services/layout-registry.service';
import { LayoutRendererService } from '../services/layout-renderer.service';
import { LayoutSelectionService } from '../services/layout-selection.service';
import { OpenLayoutsService } from '../services/localstorage.service';
import { PendingWidgetService } from '../services/pending-widget.service';
import { PermissionService } from '../services/permission.service';
import { APP_PERMISSIONS } from '../services/permissions';
import { WidgetDeleteService } from '../services/widget-delete.service';
import { WidgetStateService } from '../services/widget-state.service';
import { WidgetSettingsModalService } from '../services/widget-settings-modal';
import { createDefaultFiveSCustomBoard } from '../widgets/five-s-custom-tasks/five-s';
import { LayoutPreviewComponent } from '../widgets/layout-preview/layout-preview';
import { createDefaultTodoBoard, DEFAULT_TODO_USERS } from '../widgets/todo/todo.models';
import { WrapperComponent } from '../widgets/wrapper/wrapper';

interface WidgetConfig {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  componentType?: string;
  inputs?: Record<string, any>;
  isLocked?: boolean;
}

interface DashboardLayoutDto {
    id?: number;
    name: string;
    displayName?: string;
    boardIds?: number[];
    widgets: WidgetConfig[];
    widgetCalendarDataBatch?: WidgetCalendarDataBatchDto[];
  }

interface DashboardLayout {
  widgets: WidgetConfig[];
  name?: string;
}

type LayoutStore = Record<string, DashboardLayout>;

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogModule, ButtonModule, SkeletonModule, WrapperComponent, LayoutPreviewComponent, WarningPopup, AiFloatingWidgetComponent],
  providers: [LayoutLiveUpdatesService],
  templateUrl: './dashboard-gridstack.html',
  styleUrl: './dashboard-gridstack.scss'
})
export class DashboardComponent implements AfterViewInit, OnDestroy {
  private grid?: GridStack;
  private deleteSub!: Subscription;
  private routeSub!: Subscription;

  private readonly STORAGE_KEY = 'dashboard-layouts';
  private readonly requiredEditPermission = APP_PERMISSIONS.layoutEdit;
  private isRebuilding = false;
  private suppressNextLayoutUpdate = false;

  private readyWidgetIds = new Set<string>();
  private intersectionObserver?: IntersectionObserver;
  editMode = true;
  //NEWER MERGE THIS AS TRUE IN DEV
  showLayoutControls = false;
  aiLoading = false;
  aiLastResponse: AiCommandResponse | null = null;
  private readonly remoteAiExecutor = (command: string) => this.executeAiCommand(command);

  constructor(
    private cdr: ChangeDetectorRef,
    private destroyRef: DestroyRef,
    private router: Router,
    private widgetDeleteService: WidgetDeleteService,
    private actions: LayoutActionsService,
    private route: ActivatedRoute,
    private registry: LayoutRegistryService,
    private api: ApiService,
    private layoutRenderer: LayoutRendererService,
    private settingsModal: WidgetSettingsModalService,
    private permissions: PermissionService,
    private gridRef: GridReferenceService,
    private pendingWidgetService: PendingWidgetService,
    private layoutSelection: LayoutSelectionService,
    private openLayoutsService: OpenLayoutsService,
    private layoutLiveUpdates: LayoutLiveUpdatesService,
    private remoteAiCommands: RemoteAiCommandService,
    private widgetState: WidgetStateService,
  ) {}


  widgetMetadata: Record<string, { label: string; defaultW?: number; defaultH?: number; defaultInputs?: any }> = {
    'produced-units': {
      label: 'Produced Units',
      defaultInputs: {metricKey: 'produced-units', nodeId: 18555, day: 'yesterday', target: 90000},
      defaultW: 4,
      defaultH: 5,
    },
    'green-cross': {
      label: 'Green Cross',
      defaultInputs: {commentToggle: true},
      defaultW: 4,
      defaultH: 11,
    },
    'calendar-quality': {
      label: 'Quality',
      defaultW: 4,
      defaultH: 9,
      defaultInputs: {type: 'Quality', commentToggle: true}
    },
    'calendar-cost': {
      label: 'Cost',
      defaultW: 4,
      defaultH: 9,
      defaultInputs: {type: 'Cost', commentToggle: true}
    },
    'calendar-delivery': {
      label: 'Delivery',
      defaultW: 4,
      defaultH: 9,
      defaultInputs: {type: 'Delivery', commentToggle: true}
    },
    'calendar-people': {
      label: 'People',
      defaultW: 4,
      defaultH: 9,
      defaultInputs: {type: 'People', commentToggle: true}
    },
    'sqcdp': {
      label: 'SQCDP',
      defaultW: 20,
      defaultH: 14
    },
    'three-week-attendance': {
      label: 'Three Week Attendance',
      defaultW: 11,
      defaultH: 7,
    },

    'three-week-attendance-tasks': {
      label: 'Three Week Attendance (with Tasks)',
      defaultW: 14,
      defaultH: 7,
      defaultInputs: {showTasks: true}
    },
    'three-week-attendance-roles': {
      label: 'Three Week Attendance (with Roles)',
      defaultW: 13,
      defaultH: 7,
      defaultInputs: {showRoles: true}
    },

    'three-week-attendance-roles+tasks': {
      label: 'Three Week Attendance (with Roles & Tasks)',
      defaultW: 16,
      defaultH: 7,
      defaultInputs: {showTasks: true, showRoles: true}
    },

    'todo': {
      label: 'TODO',
      defaultW: 10,
      defaultH: 4,
      defaultInputs: { boardData: createDefaultTodoBoard(), availableUsersInput: DEFAULT_TODO_USERS },
    },

    'five-s': {
      label: '5S',
      defaultW: 10,
      defaultH: 7,
    },

    'five-s-custom-tasks': {
      label: '5S with Custom Tasks',
      defaultW: 10,
      defaultH: 7,
      defaultInputs: { boardData: createDefaultFiveSCustomBoard('') },
    },

    'label-text-input': {
      label: 'Label + Text Input',
      defaultW: 6,
      defaultH: 2.5,
      defaultInputs: {label: 'Label', value: ''},
    },
  };

  selectedWidgetType: string = '';
  selectedWidgetId: string | null = null;
  private widgetCounter = 1;

  widgets: WidgetConfig[] = [];

  loadDialogVisible = false;
  saveDialogVisible = false;
  saveLayoutName = '';
  savedLayoutIds: string[] = [];
  warningPopupVisible = false;
  warningPopupMessage = '';
  warningPopupConfirmLabel = 'Delete';
  private pendingWarningAction: 'delete' | 'clear' | null = null;

  currentLayoutId: string | null = null;

  @ViewChild(LayoutPreviewComponent) layoutPreview?: LayoutPreviewComponent;

  ngAfterViewInit() {
    this.remoteAiCommands.registerExecutor(this.remoteAiExecutor);
    const routeLayoutId = this.route.snapshot.paramMap.get('layoutId');
    if (!routeLayoutId) {
      const store = this.readStore();
      const layoutIds = Object.keys(store);
      if (layoutIds.length > 0) {
        this.currentLayoutId = layoutIds[0];
        this.widgets = store[this.currentLayoutId].widgets ?? [];
      }
    }
    this.updateWidgetCounter();
    this.cdr.detectChanges();

    setTimeout(() => {
      this.initGrid();
      this.applyPermissionMode();

      let openLoadOnInit = this.route.snapshot.queryParamMap.get('openLoadModal') === 'true';

      this.routeSub = this.route.paramMap.subscribe(params => {
        const paramId = params.get('layoutId');
        if (paramId) {
          this.pendingWidgetService.saveLastLayoutId(paramId);
          this.api.getLayout(paramId).subscribe({
            next: layout => {
              this.applyRemoteLayout(layout, paramId);
              this.layoutLiveUpdates.init(layout.name, (l) => this.onRemoteLayoutUpdated(l as LayoutDto)).catch(() => {});
              this.consumePendingWidgets();
              if (openLoadOnInit) {
                openLoadOnInit = false;
                this.openLoadDialog();
                this.clearModalQueryParams();
              }
            },
            error: () => {
              const store = this.readStore();
              const localLayout = store[paramId];
              if (localLayout) {
                this.applyLocalLayout(paramId, localLayout.widgets ?? []);
              }
              this.consumePendingWidgets();
              if (openLoadOnInit) {
                openLoadOnInit = false;
                this.openLoadDialog();
                this.clearModalQueryParams();
              }
            }
          });
        } else {
          const localStore = this.readStore();
          if (this.currentLayoutId && localStore[this.currentLayoutId]) {
            this.widgets = localStore[this.currentLayoutId].widgets ?? [];
            this.rebuildGridFromWidgets();
          }
          setTimeout(() => this.consumePendingWidgets(), 60);
        }
      });
    }, 10);

    if (this.route.snapshot.queryParamMap.get('openSaveModal') === 'true') {
      setTimeout(() => {
        this.openSaveDialog();
        this.clearModalQueryParams();
      }, 0);
    }

    this.deleteSub = this.widgetDeleteService.delete$.subscribe(() => {
      if (this.selectedWidgetId) {
        this.openWarningPopup('delete');
      }
    });

    this.actions.save$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.openSaveDialog();
    });

    this.actions.load$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.openLoadDialog();
    });
    this.actions.newLayout$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (!this.canEditLayouts()) {
        return;
      }

      this.newLayout();
      this.openSaveDialog();
    });
    this.actions.lock$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (!this.canEditLayouts()) {
        this.applyPermissionMode();
        this.cdr.detectChanges();
        return;
      }

      this.settingsModal.closeAll();
      this.toggleLockAllWidgets();
      this.editMode = !this.editMode;
      this.cdr.detectChanges();
    });
  }

  private applyPermissionMode() {
    const canEdit = this.canEditLayouts();
    this.editMode = canEdit;

    if (!canEdit) {
      this.selectedWidgetId = null;
      this.grid?.setStatic(true);
    }
  }

  private canEditLayouts(): boolean {
    return this.permissions.hasPermission(this.requiredEditPermission);
  }


  private initGrid() {
    this.grid = GridStack.init({
      column: 20,
      cellHeight: '55px',
      margin: 16,
      float: true,
      animate: false,
      resizable: {
        handles: 'se',
        autoHide: false,
      },
      disableResize: false,
      alwaysShowResizeHandle: true,
    }, '.grid-stack');

    this.gridRef.setGrid(this.grid);

    this.grid.on('change', (event, items) => {
      if (this.isRebuilding) return;
      this.onGridChange(items);
    });

    this.grid.on('removed', (event, items) => {
      if (this.isRebuilding) return;
      if (!items) return;

      (items as GridStackNode[]).forEach(item => {
        this.widgets = this.widgets.filter(w => w.id !== item.id);
      });

      this.selectedWidgetId = null;
    });

    this.grid.on('dragstop', (event, el) => {
      if (this.isRebuilding || !el?.id) return;
      if (!this.isPointerOverTrash(event)) return;

      this.selectedWidgetId = el.id;
      this.openWarningPopup('delete');
    });
  }

  ngOnDestroy() {
    this.intersectionObserver?.disconnect();
    this.remoteAiCommands.unregisterExecutor(this.remoteAiExecutor);
    this.gridRef.setGrid(null);
    if (this.grid) {
      this.grid.off('change');
      this.grid.off('removed');
      this.grid.destroy(true);
    }
    this.routeSub?.unsubscribe();
    this.deleteSub?.unsubscribe();
    this.layoutLiveUpdates.disconnect().catch(() => {});
  }

  private onGridChange(items?: GridStackNode[]) {
    if (!items) return;

    items.forEach(item => {
      const widget = this.widgets.find(w => w.id === item.id);
      if (widget) {
        widget.x = item.x ?? widget.x;
        widget.y = item.y ?? widget.y;
        widget.w = item.w ?? widget.w;
        widget.h = item.h ?? widget.h;
      }
    });
  }

  private syncWidgetsFromGrid() {
    if (!this.grid) return;

    const nodes = (this.grid as any).engine?.nodes as any[] | undefined;
    if (!nodes || nodes.length === 0) return;

    nodes.forEach(n => {
      const id = (n?.id ?? n?.el?.id) as string | undefined;
      if (!id) return;

      const widget = this.widgets.find(w => w.id === id);
      if (!widget) return;

      widget.x = n.x ?? widget.x;
      widget.y = n.y ?? widget.y;
      widget.w = n.w ?? widget.w;
      widget.h = n.h ?? widget.h;
    });
  }

  newLayout() {
    if (!this.permissions.canEditLayouts()) return;

    const store = this.readStore();
    this.currentLayoutId = this.getNextLayoutId(store);

    this.widgets = [];
    this.widgetCounter = 1;
    this.selectedWidgetId = null;

    this.rebuildGridFromWidgets();
    this.registry.refresh()
  }

  openSaveDialog() {
    if (!this.permissions.canEditLayouts()) return;

    const store = this.readStore();
    const entry = this.currentLayoutId ? store[this.currentLayoutId] : undefined;
    this.saveLayoutName = entry?.name ?? '';
    this.saveDialogVisible = true;
  }

  cancelSaveDialog() {
    this.saveDialogVisible = false;
    this.saveLayoutName = '';

    if (this.route.snapshot.queryParamMap.get('returnTo') === 'select') {
      this.router.navigate(['/select']);
    }
  }

  confirmSaveDialog() {
    const name = this.saveLayoutName?.trim();
    this.saveLayout(name || undefined, true);
    this.saveDialogVisible = false;
    this.saveLayoutName = '';
  }

  onFontSizeChange(widget: WidgetConfig, fontSize: number): void {
    if (!widget.inputs) widget.inputs = {};
    widget.inputs = {...widget.inputs, fontSize};
    this.cdr.detectChanges();  // 👈 add this line
  }

  saveLayout(name?: string, broadcast = false) {
    if (!this.permissions.canEditLayouts()) return;

    const raw = localStorage.getItem(this.STORAGE_KEY);
    let store: LayoutStore;

    try {
      store = JSON.parse(raw || '{}');
    } catch {
      return;
    }

    if (!this.currentLayoutId) this.currentLayoutId = this.getNextLayoutId(store);

    const savingEmpty = this.widgets.length === 0;
    const exists = !!store[this.currentLayoutId];

    if (savingEmpty && !exists && !name) return;

    this.syncWidgetsFromGrid();

    const existingName = store[this.currentLayoutId]?.name;

    store[this.currentLayoutId] = {
      widgets: this.widgets.map(w => ({
        id: w.id,
        x: w.x,
        y: w.y,
        w: w.w,
        h: w.h,
        componentType: w.componentType,
        inputs: w.inputs,
        isLocked: w.isLocked
      })),
      ...(name ? {name} : existingName ? {name: existingName} : {})
    };

    this.writeStore(store);
    this.registry.refresh();
    this.saveLayoutToApi(this.currentLayoutId, broadcast);
  }

  clearLayout() {
    if (!this.permissions.canEditLayouts()) return;

    this.openWarningPopup('clear');
  }

  private finishClearLayout() {
    localStorage.removeItem(this.STORAGE_KEY);
    this.savedLayoutIds = [];
    this.currentLayoutId = null;
    this.saveLayoutName = '';
    this.registry.refresh();
    window.location.reload();
  }

  confirmWarningPopup() {
    const action = this.pendingWarningAction;
    this.closeWarningPopup();

    if (action === 'delete' && this.selectedWidgetId) {
      this.removeWidget(this.selectedWidgetId);
      return;
    }

    if (action !== 'clear') {
      return;
    }
    this.api.getLayouts().subscribe({
      next: layouts => {
        const requests = layouts
          .filter(layout => layout.id != null)
          .map(layout =>
            this.api.deleteLayout(layout.id!).pipe(catchError(() => of(null)))
          );

        forkJoin(requests).subscribe({
          next: () => this.finishClearLayout(),
          error: () => this.finishClearLayout(),
        });
      },
      error: () => this.finishClearLayout(),
    });
  }

  closeWarningPopup() {
    this.warningPopupVisible = false;
    this.warningPopupMessage = '';
    this.warningPopupConfirmLabel = 'Delete';
    this.pendingWarningAction = null;
  }

  private openWarningPopup(action: 'delete' | 'clear') {
    this.pendingWarningAction = action;
    this.warningPopupVisible = true;

    if (action === 'delete') {
      this.warningPopupMessage = 'Are you sure you want to delete this widget?';
      this.warningPopupConfirmLabel = 'Delete';
      return;
    }

    this.warningPopupMessage = 'Are you sure you want to clear all saved layouts?';
    this.warningPopupConfirmLabel = 'Clear';
  }

  openLoadDialog() {
    this.loadDialogVisible = true;
  }

  private clearModalQueryParams() {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { openSaveModal: null, openLoadModal: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  onDialogOpen() {
    this.layoutPreview?.refresh();
  }

  get currentLayoutLabel(): string {
    if (!this.currentLayoutId) return '—';

    const store = this.readStore();
    const entry = store[this.currentLayoutId];
    if (entry?.name) {
      return entry.name;
    }

    return `Layout ${ this.currentLayoutId }`;
  }

  selectLayout(id: number | null) {
    if (id === null) return;
    const strId = id.toString();
    if (this.currentLayoutId === strId) {
      this.loadDialogVisible = false;
      return;
    }
    this.api.getLayout(strId).subscribe({
      next: layout => {
        this.openLayoutsService.addLayout({ id: strId, name: layout.name });
        this.applyRemoteLayout(layout, strId);
        this.layoutLiveUpdates.init(layout.name, (l) => this.onRemoteLayoutUpdated(l as LayoutDto)).catch(() => {});
      },
      error: () => {
        const store = this.readStore();
        const localLayout = store[strId];
        if (!localLayout) return;
        this.openLayoutsService.addLayout({ id: strId, name: localLayout.name ?? strId });
        this.applyLocalLayout(strId, localLayout.widgets ?? []);
      }
    });
  }

  private saveLayoutToApi(layoutId: string, broadcast = false): void {
    const payload = this.toLayoutDtoWithCalendarData(layoutId);
    const numericId = Number(layoutId);
    const updateCall = Number.isInteger(numericId) && numericId > 0
      ? this.api.updateLayoutById(numericId, payload, broadcast)
      : this.api.updateLayout(payload.name, payload, broadcast);

    if (broadcast) this.suppressNextLayoutUpdate = true;
    updateCall.subscribe({
      next: () => {
        // console.log(`Layout ${ payload.name } saved in database`);
        this.suppressNextLayoutUpdate = false;
        this.openLayoutsService.updateLayoutName(layoutId, payload.name);
      },
      error: (error) => {
        if (error?.status === 404) {
          // Create new layout if not found
          this.api.createLayout(payload, broadcast).subscribe({
            next: (updatedLayout: any) => {
              const backendLayoutId = updatedLayout?.id?.toString() || layoutId;
              const boardId = this.layoutSelection.getSelectedBoard()?.boardId ?? '11111';
              console.log("Backend Layout ID:", backendLayoutId);

              // Save to board
              this.api.updateBoardLayout(backendLayoutId, boardId).subscribe({
                next: () => {
                  console.log(`Layout ${ backendLayoutId } linked to board ${ boardId }`);

                  // ✅ Add layout to localStorage via service
                  this.openLayoutsService.addLayout({
                    id: backendLayoutId,
                    name: payload.name
                  });

                  this.router.navigate(['/dashboard', backendLayoutId]);
                },
                error: err => console.error('Failed to update board layout', err)
              });
            },
            error: createError => {
              this.suppressNextLayoutUpdate = false;
              console.error('Failed to create layout in database', createError);
            }
          });
          this.suppressNextLayoutUpdate = false;
          return;
        }
        this.suppressNextLayoutUpdate = false;
        console.error('Failed to save layout in database', error);
      }
    });
  }

  /**
   * Build the layout payload including widget calendar data for backend atomic save.
   */
  private toLayoutDtoWithCalendarData(layoutId: string): any {
    const store = this.readStore();
    const userName = this.saveLayoutName?.trim() || store[layoutId]?.name || '';
    const displayName = userName;

    // List of all calendar widget types
    const calendarWidgetTypes = [
      'green-cross',
      'calendar-quality',
      'calendar-cost',
      'calendar-delivery',
      'calendar-people',
    ];

    const getCalendarStorageKey = (type: string) => {
      if (calendarWidgetTypes.includes(type)) {
        return 'calenderData';
      }
      return '';
    };

    const widgets = this.widgets.map((widget, idx) => {
      const tempId = widget.id || `widget-${idx + 1}`;
      const base: any = {
        type: widget.componentType ?? null,
        posX: widget.x,
        posY: widget.y,
        width: widget.w,
        height: widget.h,
        inputs: { ...(widget.inputs || {}), widgetId: tempId },
      };
      if (calendarWidgetTypes.includes(widget.componentType || '')) {
        const storageKey = getCalendarStorageKey(widget.componentType || '');
        if (storageKey) {
          const raw = localStorage.getItem(storageKey);
          let allData: Record<string, any> = {};
          if (raw) {
            try { allData = JSON.parse(raw); } catch { allData = {}; }
          }
          const widgetId = widget.inputs?.['widgetId'] || tempId;
          if (allData[widgetId]) {
            const isUseApiWidget = !!widget.inputs?.['useApi'];
            if (isUseApiWidget) {
              const transformed: Record<string, { value: ''; comments: any[] }> = {};
              for (const [dateKey, entry] of Object.entries(allData[widgetId] || {})) {
                const comments = Array.isArray((entry as any)?.comments) ? (entry as any).comments : [];
                if (comments.length > 0) {
                  transformed[dateKey] = {
                    value: '',
                    comments,
                  };
                }
              }
              base.productionData = transformed;
            } else {
              base.productionData = allData[widgetId];
            }
          }
        }
      }
      return base;
    });

    return {
      name: userName || `Layout ${ layoutId }`,
      displayName: displayName || `Layout ${ layoutId }`,
      widgets,
    };
  }


  private toLayoutWidgetDto(widget: WidgetConfig): LayoutWidgetDto {
    const sanitizedInputs = this.sanitizeWidgetInputs(widget.inputs);
    const aiComment = sanitizedInputs?.['aiComment'];
    return {
      type: widget.componentType ?? null,
      posX: widget.x,
      posY: widget.y,
      width: widget.w,
      height: widget.h,
      comment: typeof aiComment === 'string' ? aiComment : null,
      inputs: sanitizedInputs,
    };
  }

  private applyRemoteLayout(layout: LayoutDto, layoutIdOverride?: string): void {
    const effectiveLayoutId = layoutIdOverride
      ?? layout.id?.toString()
      ?? this.currentLayoutId
      ?? layout.name;

    const widgets: WidgetConfig[] = (layout.widgets ?? []).map((widget, index) => ({
      id: (widget as any).id || `widget-${ index + 1 }`,
      x: widget.posX,
      y: widget.posY,
      w: widget.width,
      h: widget.height,
      componentType: widget.type ?? undefined,
      inputs: (() => {
        const fromApi = widget.inputs && Object.keys(widget.inputs).length > 0
          ? this.cloneInputs(widget.inputs as Record<string, any>)
          : this.getDefaultInputsForType(widget.type) ?? {};

        if (widget.comment && !fromApi['aiComment']) {
          fromApi['aiComment'] = widget.comment;
        }

        return this.augmentWidgetInputs(fromApi, layout.name, `widget-${index + 1}`);
      })(),
    }));

    const store = this.readStore();
    const existingName = store[effectiveLayoutId]?.name;
    const nameFromApi = layout.displayName ?? layout.name;

    store[effectiveLayoutId] = {
      widgets,
      name: existingName ?? nameFromApi,
    };

    this.writeStore(store);
    this.registry.refresh();

    // Restore calendar data for all calendar widgets
    const calendarWidgetTypes = [
      'green-cross',
      'calendar-quality',
      'calendar-cost',
      'calendar-delivery',
      'calendar-people',
    ];
    const getCalendarStorageKey = (type: string) => {
      if (calendarWidgetTypes.includes(type)) {
        return 'calenderData';
      }
      return '';
    };

    (layout.widgets ?? []).forEach(widget => {
      const widgetWithCalendar: any = widget;
      if (widget.type === 'green-cross' && Array.isArray(widgetWithCalendar.calendarData)) {
        const storageKey = 'calenderData';
        // Load existing data for all widgets of this type
        let allData: Record<string, any> = {};
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          try { allData = JSON.parse(raw); } catch { allData = {}; }
        }
        const widgetId = widget.inputs?.['widgetId'] || (widget as any).id;
        if (!widgetId) return;
        const widgetData: Record<string, any> = {};
        widgetWithCalendar.calendarData.forEach((entry: any, idx: number) => {
          const date = entry.date;
          if (!date) return;
          // If entry.value is a number or string-number, store as value
          let value = entry.value;
          if (value !== undefined && value !== null && value !== '') {
            value = Number(value);
            if (!isNaN(value)) {
              widgetData[date] = widgetData[date] || { value: 0, comments: [] };
              widgetData[date].value = value;
            }
          }
          // If entry.comment is present, store as a comment object
          if (entry.comment && entry.comment !== '') {
            widgetData[date] = widgetData[date] || { comments: [] };
            // Generate a comment object similar to your example
            const commentObj = {
              id: `comment-${Date.now()}${Math.floor(Math.random()*10000)}`,
              title: entry.comment,
              description: '',
              dayKey: date,
              order: idx,
              createdAt: new Date().toISOString(),
            };
            if (!Array.isArray(widgetData[date].comments)) widgetData[date].comments = [];
            widgetData[date].comments.push(commentObj);
          }
        });
        allData[widgetId] = widgetData;
        localStorage.setItem(storageKey, JSON.stringify(allData));
      } else if (calendarWidgetTypes.includes(widget.type || '') && Array.isArray(widgetWithCalendar.calendarData)) {
        const storageKey = getCalendarStorageKey(widget.type || '');
        if (storageKey) {
          let allData: Record<string, any> = {};
          const raw = localStorage.getItem(storageKey);
          if (raw) {
            try { allData = JSON.parse(raw); } catch { allData = {}; }
          }

          const widgetId = widget.inputs?.['widgetId'] || (widget as any).id;
          if (!widgetId) return;

          const widgetData: Record<string, { value: number | ''; comments: any[] }> = {};
          widgetWithCalendar.calendarData.forEach((entry: any, idx: number) => {
            if (!entry?.date) return;
            const rawValue = entry.value;
            const value = rawValue === '' || rawValue === null || rawValue === undefined
              ? ''
              : (() => {
                  const numericValue = Number(rawValue);
                  return Number.isFinite(numericValue) ? numericValue : '';
                })();
            const comments = entry.comment
              ? [{
                  id: `comment-${Date.now()}-${idx}`,
                  title: entry.comment,
                  description: '',
                  dayKey: entry.date,
                  order: idx,
                  createdAt: new Date().toISOString(),
                }]
              : [];
            widgetData[entry.date] = { value, comments };
          });

          allData[widgetId] = widgetData;
          localStorage.setItem(storageKey, JSON.stringify(allData));
        }
      }
    });

    // Render widgets only after calendar data has been restored so widget init can read it.
    this.applyLocalLayout(effectiveLayoutId, widgets);
  }

  private buildInputsFromComponentType(componentType: string | null): Record<string, any> | undefined {
    switch (componentType) {
      case 'calendar-quality':
        return {type: 'Quality'};
      case 'calendar-cost':
        return {type: 'Cost'};
      case 'calendar-delivery':
        return {type: 'Delivery'};
      case 'calendar-people':
        return {type: 'People'};
      default:
        return undefined;
    }
  }

  private getDefaultInputsForType(componentType: string | null): Record<string, any> | undefined {
    if (!componentType) {
      return undefined;
    }

    const metadataDefaults = this.widgetMetadata[componentType]?.defaultInputs;
    if (metadataDefaults) {
      return this.cloneInputs(metadataDefaults);
    }

    return this.buildInputsFromComponentType(componentType);
  }

  private applyLocalLayout(layoutId: string, widgets: WidgetConfig[]): void {
    this.loadDialogVisible = false;
    this.currentLayoutId = layoutId;
    this.pendingWidgetService.saveLastLayoutId(layoutId);
    this.widgets = widgets;
    this.selectedWidgetId = null;
    this.updateWidgetCounter();
    this.rebuildGridFromWidgets();
  }

  private onRemoteLayoutUpdated(layout: LayoutDto): void {
    if (this.suppressNextLayoutUpdate) {
      this.suppressNextLayoutUpdate = false;
      return;
    }
    this.applyRemoteLayout(layout);
  }

  private compareLayoutIds(a: string, b: string): number {
    const aNum = Number(a);
    const bNum = Number(b);

    if (Number.isFinite(aNum) && Number.isFinite(bNum)) {
      return aNum - bNum;
    }

    return a.localeCompare(b);
  }

  private readStore(): LayoutStore {
    try {
      return JSON.parse(localStorage.getItem(this.STORAGE_KEY) || '{}');
    } catch {
      return {};
    }
  }

  private writeStore(store: LayoutStore) {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(store));
  }

  private sanitizeWidgetInputs(inputs?: Record<string, any>): Record<string, any> | undefined {
    if (!inputs) {
      return undefined;
    }

    return Object.entries(inputs).reduce<Record<string, any>>((acc, [key, value]) => {
      if (key === 'layoutId' || key === 'widgetInstanceId' || value === undefined) {
        return acc;
      }

      acc[key] = value;
      return acc;
    }, {});
  }

  private augmentWidgetInputs(inputs: Record<string, any>, layoutId: string | null, widgetId: string): Record<string, any> {
    return {
      ...inputs,
      layoutId,
      widgetInstanceId: widgetId,
    };
  }

  private cloneInputs<T>(value: T): T {
    return JSON.parse(JSON.stringify(value)) as T;
  }

  private getNextLayoutId(store: LayoutStore): string {
    const nums = Object.keys(store)
      .map(k => Number(k))
      .filter(n => Number.isFinite(n));

    return nums.length ? String(Math.max(...nums) + 1) : '1';
  }

  isWidgetReady(id: string): boolean {
    return this.readyWidgetIds.has(id);
  }

  private setupIntersectionObserver(): void {
    this.intersectionObserver?.disconnect();
    this.readyWidgetIds.clear();

    this.intersectionObserver = new IntersectionObserver(
      (entries) => {
        let changed = false;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = (entry.target as HTMLElement).id;
            if (id && !this.readyWidgetIds.has(id)) {
              this.readyWidgetIds.add(id);
              this.intersectionObserver?.unobserve(entry.target);
              changed = true;
            }
          }
        }
        if (changed) this.cdr.detectChanges();
      },
      { threshold: 0, rootMargin: '200px 0px' }
    );

    this.widgets.forEach(w => {
      const el = document.getElementById(w.id);
      if (el) this.intersectionObserver!.observe(el);
    });
  }

  private rebuildGridFromWidgets() {
    if (!this.grid) return;

    this.isRebuilding = true;

    this.grid.removeAll(false);
    this.cdr.detectChanges();

    setTimeout(() => {
      this.widgets.forEach(w => {
        this.grid?.makeWidget(`#${ w.id }`);
        if (w.isLocked) {

          const el = document.getElementById(w.id);

          if (el) {
            this.grid?.update(el, {
              locked: true,
              noMove: true,
              noResize: true
            });

            el.classList.add('locked');
          }

        }
      });
      this.isRebuilding = false;
      this.setupIntersectionObserver();
    }, 50);
  }

  updateWidgetCounter() {
    const widgetNumbers = this.widgets
      .map(w => {
        const match = w.id.match(/widget-(\d+)/);
        return match ? parseInt(match[1], 10) : 0;
      })
      .filter(n => n > 0);

    if (widgetNumbers.length > 0) {
      this.widgetCounter = Math.max(...widgetNumbers) + 1;
    }
  }

  getComponentClass(componentType: string): Type<any> | null {
    if (componentType.startsWith('calendar-')) {
      return this.layoutRenderer.componentMap['calendar'] || null;
    }
    return this.layoutRenderer.componentMap[componentType] || null;
  }

  getComponentInputs(widget: WidgetConfig): Record<string, any> {
    return {
      ...(widget.inputs ?? {}),
      widgetId: widget.id,
      boardId: this.currentLayoutId ?? 'default',
    };
  }

  getAvailableWidgetTypes() {
    return Object.keys(this.widgetMetadata).map(key => ({
      key,
      label: this.widgetMetadata[key]?.label || key,
    }));
  }

  private getNextYPosition(): number {
    if (this.widgets.length === 0) return 0;
    return Math.max(...this.widgets.map(w => w.y + w.h));
  }

  addWidget() {
    if (!this.permissions.canEditLayouts()) return;

    if (!this.selectedWidgetType) return;

    let store = this.readStore();
    if (!this.currentLayoutId) {
      // If no layout is selected and none exist, create the first one
      const layoutIds = Object.keys(store);
      if (layoutIds.length > 0) {
        this.currentLayoutId = layoutIds[0];
        this.widgets = store[this.currentLayoutId].widgets ?? [];
      } else {
        this.currentLayoutId = this.getNextLayoutId(store);
        this.widgets = [];
      }
    }

    const meta = this.widgetMetadata[this.selectedWidgetType];
    const commentToggle = meta?.defaultInputs?.commentToggle ?? false;
    const widgetId = `widget-${this.widgetCounter++}`;
    this.readyWidgetIds.add(widgetId);
    const baseInputs = this.widgetMetadata[this.selectedWidgetType]?.defaultInputs || {};
    const newWidget: WidgetConfig = {
      id: widgetId,
      x: 0,
      y: this.getNextYPosition(),
      w: meta?.defaultW ?? 8,
      h: (meta?.defaultH ?? 5) + (commentToggle ? 3 : 0),
      componentType: this.selectedWidgetType,
      inputs: this.augmentWidgetInputs(
        this.cloneInputs(this.widgetMetadata[this.selectedWidgetType]?.defaultInputs || {}),
        this.currentLayoutId,
        `widget-${this.widgetCounter - 1}`,
      )
    };

    this.widgets.push(newWidget);

    if (this.grid) {
      setTimeout(() => {
        this.grid?.makeWidget(`#${ newWidget.id }`);
        this.saveLayout(undefined, true);
      }, 50);
    } else {
      this.saveLayout(undefined, true);
    }

    this.selectedWidgetType = '';
  }

  onAiCommand(command: string) {
    this.aiLoading = true;
    this.aiLastResponse = null;
    this.executeAiCommand(command).subscribe({
      next: (response) => {
        this.aiLoading = false;
        this.aiLastResponse = response;
        if (response.success && response.updatedLayout) {
          this.suppressNextLayoutUpdate = true;
          this.applyRemoteLayout(response.updatedLayout);
        }
      },
      error: (err) => {
        this.aiLoading = false;
        this.aiLastResponse = {
          message: err?.error?.message || err?.message || 'Request failed.',
          success: false,
          requiresClarification: false,
          actions: [],
        };
      },
    });
  }

  private executeAiCommand(command: string): Observable<AiCommandResponse> {
    if (!this.currentLayoutId) {
      return of({
        message: 'You need to be in an active layout.',
        success: false,
        requiresClarification: false,
        actions: [],
      });
    }

    const commandWithRuntimeContext = this.enrichAiCommandWithAttendanceContext(command);
    const payload = this.toLayoutDtoWithCalendarData(this.currentLayoutId);
    const layoutName = payload.name;

    return this.api.updateLayout(layoutName, payload).pipe(
      catchError(err => {
        if (err?.status === 404) {
          return this.api.createLayout(payload);
        }
        return throwError(() => err);
      }),
      switchMap(() => {
        const boardId = this.layoutSelection.getSelectedBoard()?.boardId;
        return this.api.interpretAiCommand({
          layoutName,
          command: commandWithRuntimeContext,
          context: {
            boardId: boardId ? Number(boardId) : undefined,
          },
        });
      })
    );
  }

  private enrichAiCommandWithAttendanceContext(command: string): string {
    const hasAttendanceWidget = this.widgets.some(w =>
      (w.componentType ?? '').startsWith('three-week-attendance')
    );

    if (!hasAttendanceWidget) {
      return command;
    }

    const saved = localStorage.getItem('attendanceData');
    if (!saved) {
      return command;
    }

    try {
      const parsed = JSON.parse(saved);
      const people = Array.isArray(parsed?.people)
        ? parsed.people.map((p: any) => p?.name).filter((n: unknown) => typeof n === 'string' && n.trim().length > 0)
        : [];

      const validDates = Array.isArray(parsed?.people?.[0]?.days)
        ? parsed.people[0].days
          .map((d: any) => {
            const dt = new Date(d?.date);
            if (Number.isNaN(dt.getTime())) return null;
            return {
              day: dt.getDate(),
              iso: dt.toISOString().slice(0, 10),
            };
          })
          .filter((x: any) => x !== null)
        : [];

      if (!people.length || !validDates.length) {
        return command;
      }

      const uniqueDays = Array.from(new Set(validDates.map((d: { day: number }) => d.day))) as number[];
      uniqueDays.sort((a, b) => a - b);
      const dateHints = validDates.map((d: { iso: string; day: number }) => `${ d.iso } (day ${ d.day })`).join(', ');

      return `${ command }

ATTENDANCE_CONTEXT:
- Valid worker names: ${ people.join(', ') }
- Valid day numbers in current 3-week window: ${ uniqueDays.join(', ') }
- Valid dates in current 3-week window: ${ dateHints }
- IMPORTANT: Use ONLY these worker names and dates when updating attendance.`;
    } catch {
      return command;
    }
  }

  selectWidget(id: string) {

    if (this.grid?.opts.staticGrid) {
      return;
    }
    this.selectedWidgetId = this.selectedWidgetId === id ? null : id;
  }

  removeWidget(id: string) {
    if (!this.permissions.canEditLayouts()) return;

    const widget = this.widgets.find(w => w.id === id); // 🔹 find widget
    if (widget?.isLocked) {
      return;
    }

    // Purge per-widget state (comments, calendar days, tasks, attendance, etc.) before
    // removing the widget, so re-creating a widget with the same id doesn't rehydrate
    // the deleted widget's data.
    this.purgeWidgetState(widget);

    const el = document.getElementById(id);
    if (el && this.grid) {
      this.grid.removeWidget(el, true);
    }

    this.widgets = this.widgets.filter(w => w.id !== id);
    this.selectedWidgetId = null;

    this.saveLayout(undefined, true);
  }

  private purgeWidgetState(widget: WidgetConfig | undefined): void {
    if (!widget) return;

    const boardId = this.currentLayoutId ?? 'default';
    const widgetId = (widget.inputs?.['widgetId'] as string | undefined) ?? widget.id;
    if (!widgetId) return;

    const type = widget.componentType ?? '';

    // SQCDP embeds five sub-widgets, each with its own state row keyed by a suffixed id.
    if (type === 'sqcdp') {
      const subs: Array<{ repoKey: string; suffix: string }> = [
        { repoKey: 'green-cross', suffix: '-safety' },
        { repoKey: 'calendar', suffix: '-quality' },
        { repoKey: 'calendar', suffix: '-cost' },
        { repoKey: 'calendar', suffix: '-delivery' },
        { repoKey: 'calendar', suffix: '-people' },
      ];
      for (const sub of subs) {
        this.widgetState.delete(sub.repoKey, boardId, widgetId + sub.suffix).subscribe({
          error: (err) => console.warn(`[dashboard] Failed to purge ${sub.repoKey} state for ${widgetId + sub.suffix}`, err),
        });
      }
      return;
    }

    let repoKey: string | null = null;
    if (type.startsWith('calendar-') || type === 'calendar') repoKey = 'calendar';
    else if (type === 'green-cross') repoKey = 'green-cross';
    else if (type === 'todo') repoKey = 'todo';
    else if (type === 'five-s') repoKey = 'five-s';
    else if (type === 'five-s-custom-tasks') repoKey = 'five-s-custom-tasks';
    else if (type.startsWith('three-week-attendance')) repoKey = 'three-week-attendance';

    if (!repoKey) return;

    this.widgetState.delete(repoKey, boardId, widgetId).subscribe({
      error: (err) => console.warn(`[dashboard] Failed to purge ${repoKey} state for ${widgetId}`, err),
    });
  }

  private isPointerOverTrash(event: Event): boolean {
    const trash = document.getElementById('widget-trash');
    if (!trash) return false;

    const mouseEvent = event as MouseEvent;
    if (typeof mouseEvent.clientX !== 'number' || typeof mouseEvent.clientY !== 'number') {
      return false;
    }

    const rect = trash.getBoundingClientRect();
    return mouseEvent.clientX >= rect.left
      && mouseEvent.clientX <= rect.right
      && mouseEvent.clientY >= rect.top
      && mouseEvent.clientY <= rect.bottom;
  }


  toggleLockAllWidgets() {

    if (this.permissions.canEditLayouts()) {
      if (!this.grid) return;
      if (this.grid.opts.staticGrid) {
        this.grid.setStatic(false);
      } else {
        this.grid.setStatic(true);
        this.selectedWidgetId = null; // Unselect widget if any is selected
      }
    }

    if (!this.permissions.canEditLayouts()) {
      this.grid?.setStatic(true);
    }
  }

  private consumePendingWidgets() {
    const pending = this.pendingWidgetService.getQueue();
    if (!pending.length) return;

    this.pendingWidgetService.clearQueue();

    pending.forEach(widget => {
      const meta = this.widgetMetadata[widget.componentType];
      if (!meta) return;

      const lastLayoutId = this.pendingWidgetService.getLastLayoutId();

      const doAdd = () => {
        const widgetId = `widget-${this.widgetCounter++}`;
        this.readyWidgetIds.add(widgetId);
        const baseInputs = { ...(meta.defaultInputs ?? {}), ...(widget.inputs ?? {}), widgetId };
        const newWidget: WidgetConfig = {
          id: widgetId,
          x: widget.posX ?? 0,
          y: widget.posY ?? this.getNextYPosition(),
          w: widget.defaultW ?? meta.defaultW ?? 8,
          h: widget.defaultH ?? meta.defaultH ?? 5,
          componentType: widget.componentType,
          inputs: baseInputs,
        };
        this.widgets.push(newWidget);
        this.cdr.detectChanges();
        setTimeout(() => {
          this.grid?.makeWidget(`#${ newWidget.id }`);
          this.saveLayout(undefined, true);
        }, 100);
      };

      if (!lastLayoutId || this.currentLayoutId === lastLayoutId) {
        doAdd();
        return;
      }

      this.api.getLayout(lastLayoutId).subscribe({
        next: layout => {
          this.applyRemoteLayout(layout, lastLayoutId);
          setTimeout(doAdd, 100);
        },
        error: () => {
          const store = this.readStore();
          const localLayout = store[lastLayoutId];
          if (localLayout) {
            this.applyLocalLayout(lastLayoutId, localLayout.widgets ?? []);
            setTimeout(doAdd, 100);
          } else {
            doAdd();
          }
        }
      });
    });
  }

  onWidgetSettingsChanged(widget: any, inputs: Record<string, any>): void {
    widget.inputs = inputs;
    this.cdr.detectChanges();
    this.saveLayout(undefined, true);  // broadcast=true to notify other clients
  }
}
