import { CommonModule } from '@angular/common';
import { Component, effect, inject, input, OnDestroy, OnInit } from '@angular/core';
import { BaseWidget } from 'gridstack/dist/angular';
import { ButtonModule } from 'primeng/button';
import { Subject, takeUntil } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { InputGroupModule } from 'primeng/inputgroup';
import { DialogModule } from 'primeng/dialog';
import { SkeletonModule } from 'primeng/skeleton';
import { InputNumberModule } from 'primeng/inputnumber';
import { FiveSService } from '../five-s-custom-tasks/service';
import { WidgetLiveUpdatesService } from '../../services/widget-live-updates.service';
import {
  FiveSBoard,
  AuditItem,
  TaskDefinition,
  FiveSCategory,
  createDefaultFiveSCustomBoard,
} from '../five-s-custom-tasks/five-s';

// Re-export so existing imports don't break
export type { FiveSBoard, AuditItem, TaskDefinition, FiveSCategory };

enum DialogMode {
  None = 'none',
  Add = 'add',
  Edit = 'edit'
}

enum LoadingState {
  Idle = 'idle',
  Loading = 'loading',
  Error = 'error'
}

@Component({
  selector: 'app-five-s',
  standalone: true,
  providers: [FiveSService, WidgetLiveUpdatesService],
  imports: [CommonModule, ButtonModule, FormsModule, InputTextModule, InputGroupModule, DialogModule, SkeletonModule, InputNumberModule],
  templateUrl: './five-s.html',
  styleUrl: './five-s.scss',
})
export class FiveS extends BaseWidget implements OnInit, OnDestroy {
  private fiveSService = inject(FiveSService);
  private liveUpdates = inject(WidgetLiveUpdatesService);
  private destroy$ = new Subject<void>();
  private connectedRealtimeKey: string | null = null;

  readonly title = input<string>('5S');
  readonly configuredWidgetId = input<string>('');
  readonly boardData = input<FiveSBoard | null>(null);
  readonly boardId = input<string>('');
  readonly widgetInstanceId = input<string | null>(null);

  private _widgetId: string = '';

  get widgetId(): string {
    if (!this._widgetId) {
      this._widgetId = this.widgetInstanceId() || this.configuredWidgetId() || `widget-${ Date.now() }-${ Math.random().toString(36).substr(2, 9) }`;
    }
    return this._widgetId;
  }

  board: FiveSBoard | null = null;
  loadingState = LoadingState.Loading;

  dialogMode = DialogMode.None;
  selectedItemToEdit: AuditItem | null = null;

  newArea: string = '';
  newNotes: string = '';
  newScores: Record<string, number> = {};
  newTaskDefinitions: TaskDefinition[] = [];

  newTaskName: string = '';
  selectedCategory: FiveSCategory = 'sort';
  showAddTaskInline: boolean = false;

  readonly categories: { key: FiveSCategory; label: string }[] = [
    { key: 'sort', label: 'Sort (Seiri)' },
    { key: 'setInOrder', label: 'Set In Order (Seiton)' },
    { key: 'shine', label: 'Shine (Seiso)' },
    { key: 'standardize', label: 'Standardize (Seiketsu)' },
    { key: 'sustain', label: 'Sustain (Shitsuke)' }
  ];

  constructor() {
    super();

    effect(() => {
      const widgetId = this.widgetId;
      this.fiveSService.setPersistenceContext(widgetId, 'five-s', this.widgetInstanceId() ?? widgetId, this.boardId());
      void this.fiveSService.loadBoard(widgetId, this.boardData());
      void this.ensureRealtimeConnection();
    });
  }

  get loading(): boolean {
    return this.loadingState === LoadingState.Loading;
  }

  get showAddDialog(): boolean {
    return this.dialogMode === DialogMode.Add;
  }

  set showAddDialog(value: boolean) {
    this.dialogMode = value ? DialogMode.Add : DialogMode.None;
  }

  get showEditDialog(): boolean {
    return this.dialogMode === DialogMode.Edit;
  }

  set showEditDialog(value: boolean) {
    this.dialogMode = value ? DialogMode.Edit : DialogMode.None;
  }

  async ngOnInit() {
    this.fiveSService.getBoard$(this.widgetId)
      .pipe(takeUntil(this.destroy$))
      .subscribe(board => {
        this.board = board;
        this.loadingState = LoadingState.Idle;
        if (board && Object.keys(this.newScores).length === 0) {
          this.initializeScoresForNewItem();
        }
      });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
    this.liveUpdates.disconnect().catch(() => {});
  }

  async loadData() {
    try {
      this.loadingState = LoadingState.Loading;
      await this.fiveSService.loadBoard(this.widgetId, this.boardData());
    } catch (error) {
      console.error('Failed to load 5S board:', error);
      this.loadingState = LoadingState.Error;
    }
  }

  calculateTotal(item: AuditItem): number {
    if (!item.taskDefinitions) return 0;
    const taskIds = new Set(item.taskDefinitions.map(t => t.id));
    return Object.entries(item.scores)
      .filter(([taskId]) => taskIds.has(taskId))
      .reduce((sum, [, score]) => sum + score, 0);
  }

  getScoreColor(score: number): string {
    if (score >= 4) return 'score-good';
    if (score >= 3) return 'score-medium';
    return 'score-poor';
  }

  getTotalColor(total: number, item: AuditItem): string {
    if (!item.taskDefinitions) return 'total-poor';
    const maxScore = item.taskDefinitions.length * 5;
    const percentage = (total / maxScore) * 100;
    if (percentage >= 80) return 'total-good';
    if (percentage >= 60) return 'total-medium';
    return 'total-poor';
  }

  getMaxScore(item?: AuditItem): number {
    if (item) {
      return item.taskDefinitions ? item.taskDefinitions.length * 5 : 0;
    }
    return this.newTaskDefinitions.length * 5;
  }

  initializeScoresForNewItem() {
    this.newScores = {};
    this.newTaskDefinitions.forEach(task => {
      this.newScores[task.id] = 3;
    });
  }

  getTasksByCategory(category: FiveSCategory, item?: AuditItem): TaskDefinition[] {
    const tasks = item ? item.taskDefinitions : this.newTaskDefinitions;
    if (!tasks) return [];
    return tasks
      .filter(task => task.category === category)
      .sort((a, b) => a.order - b.order);
  }

  getCategoryLabel(category: FiveSCategory): string {
    return this.categories.find(c => c.key === category)?.label || category;
  }

  hasTasksInCategory(category: FiveSCategory, item?: AuditItem): boolean {
    return this.getTasksByCategory(category, item).length > 0;
  }

  async addItem() {
    try {
      this.loadingState = LoadingState.Loading;
      await this.fiveSService.addAuditItem(this.widgetId, this.newArea, this.newTaskDefinitions, this.newScores, this.newNotes);
      this.resetForm();
      this.dialogMode = DialogMode.None;
    } catch (error) {
      console.error('Failed to add audit item:', error);
    } finally {
      this.loadingState = LoadingState.Idle;
    }
  }

  editItemDialog(item: AuditItem) {
    this.selectedItemToEdit = item;
    this.newArea = item.area;
    this.newNotes = item.notes || '';
    this.newTaskDefinitions = JSON.parse(JSON.stringify(item.taskDefinitions));
    this.newScores = { ...item.scores };
    this.dialogMode = DialogMode.Edit;
  }

  async editItem() {
    const item = this.selectedItemToEdit;

    if (!item) {
      this.dialogMode = DialogMode.None;
      this.loadingState = LoadingState.Idle;
      this.selectedItemToEdit = null;
      return;
    }

    try {
      this.loadingState = LoadingState.Loading;
      await this.fiveSService.editAuditItem(
        this.widgetId,
        item.id,
        this.newArea,
        this.newTaskDefinitions,
        this.newScores,
        this.newNotes
      );
      this.resetForm();
      this.dialogMode = DialogMode.None;
    } catch (error) {
      console.error('Failed to edit audit item:', error);
    } finally {
      this.loadingState = LoadingState.Idle;
    }
  }

  async deleteItem(): Promise<void> {
    const item = this.selectedItemToEdit;
    if (!item) return;

    try {
      this.loadingState = LoadingState.Loading;
      await this.fiveSService.deleteAuditItem(this.widgetId, item.id);
      this.resetForm();
      this.dialogMode = DialogMode.None;
    } catch (error) {
      console.error('Failed to delete audit item:', error);
    } finally {
      this.loadingState = LoadingState.Idle;
    }
  }

  onEditDialogClose() {
    this.resetForm();
    this.showAddTaskInline = false;
    this.newTaskName = '';
  }

  private resetForm() {
    this.newArea = '';
    this.newNotes = '';
    this.newScores = {};
    this.newTaskDefinitions = [];
    this.selectedItemToEdit = null;
    this.showAddTaskInline = false;
    this.newTaskName = '';
  }

  async addTask() {
    if (!this.newTaskName.trim()) return;

    const tasksInCategory = this.getTasksByCategory(this.selectedCategory);
    const newTask: TaskDefinition = {
      id: `task-${ Date.now() }`,
      name: this.newTaskName.trim(),
      category: this.selectedCategory,
      order: tasksInCategory.length
    };

    this.newTaskDefinitions.push(newTask);
    this.newScores[newTask.id] = 3;
    this.newTaskName = '';
  }

  async deleteTask(taskId: string) {
    const taskIndex = this.newTaskDefinitions.findIndex(t => t.id === taskId);
    if (taskIndex >= 0) {
      this.newTaskDefinitions.splice(taskIndex, 1);
      delete this.newScores[taskId];
    }
  }

  openAddDialog() {
    this.resetForm();
    this.showAddDialog = true;
  }

  private async ensureRealtimeConnection(): Promise<void> {
    const boardId = this.boardId();
    const widgetId = this.widgetInstanceId() ?? this.widgetId;
    if (!boardId || !widgetId) {
      return;
    }

    const connectionKey = `${boardId}:${widgetId}:five-s`;
    if (this.connectedRealtimeKey === connectionKey) {
      return;
    }

    if (this.connectedRealtimeKey) {
      await this.liveUpdates.disconnect().catch(() => {});
    }

    await this.liveUpdates.connectForWidget({
      boardId,
      widgetId,
      widgetType: 'five-s',
      onUpdate: (payload) => {
        this.fiveSService.applyBoard(this.widgetId, payload as FiveSBoard | null);
      }
    }).then(() => {
      this.connectedRealtimeKey = connectionKey;
    }).catch(err => console.warn('[FiveS] Realtime connection failed', err));
  }
}
