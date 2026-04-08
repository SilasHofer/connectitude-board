import { CommonModule } from '@angular/common';
import { Component, inject, input, OnDestroy, OnInit } from '@angular/core';
import { BaseWidget } from 'gridstack/dist/angular';
import { ButtonModule } from 'primeng/button';
import { Subject, takeUntil } from 'rxjs';
import { FiveSService } from './service';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { InputGroupModule } from 'primeng/inputgroup'
import { DialogModule } from 'primeng/dialog';
import { SkeletonModule } from 'primeng/skeleton';
import { InputNumberModule } from 'primeng/inputnumber';
import { WidgetLiveUpdatesService } from '../../services/widget-live-updates.service';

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

export interface FiveSBoard {
  id: string;
  name: string;
  auditItems: AuditItem[];
}

export interface AuditItem {
  id: string;
  area: string;
  scores: {
    sort: number;
    setInOrder: number;
    shine: number;
    standardize: number;
    sustain: number;
  };
  notes?: string;
  date: Date;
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

  readonly title = input<string>('5S');
  readonly widgetId = input<string>('default-widget');
  readonly boardId = input<string>('default');

  board: FiveSBoard | null = null;
  loadingState = LoadingState.Loading;

  dialogMode = DialogMode.None;
  selectedItemToEdit: AuditItem | null = null;

  newArea: string = '';
  newNotes: string = '';
  newScores = {
    sort: 1,
    setInOrder: 1,
    shine: 1,
    standardize: 1,
    sustain: 1
  };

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
    this.fiveSService.init(this.boardId(), this.widgetId());

    this.fiveSService.board$
      .pipe(takeUntil(this.destroy$))
      .subscribe(board => {
        this.board = board;
        this.loadingState = LoadingState.Idle;
      });

    this.loadData();

    this.liveUpdates.connectForWidget({
      boardId: this.boardId(),
      widgetId: this.widgetId(),
      widgetType: 'five-s',
      onUpdate: (payload) => {
        if (payload) {
          this.fiveSService.setBoard(payload as FiveSBoard);
        }
      }
    }).catch(err => console.warn('[FiveS] Realtime connection failed', err));
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
    this.liveUpdates.disconnect().catch(() => {});
  }

  async loadData() {
    try {
      this.loadingState = LoadingState.Loading;
      await this.fiveSService.loadBoard();
    } catch (error) {
      console.error('Failed to load 5S board:', error);
      this.loadingState = LoadingState.Error;
    }
  }

  calculateTotal(item: AuditItem): number {
    return item.scores.sort +
          item.scores.setInOrder +
          item.scores.shine +
          item.scores.standardize +
          item.scores.sustain;
  }

  getScoreColor(score: number): string {
    if (score >= 4) return 'score-good';
    if (score >= 3) return 'score-medium';
    return 'score-poor';
  }

  getTotalColor(total: number): string {
    const maxScore = 25;
    const percentage = (total / maxScore) * 100;
    if (percentage >= 80) return 'total-good';
    if (percentage >= 60) return 'total-medium';
    return 'total-poor';
  }

  async addItem() {
    try {
      this.loadingState = LoadingState.Loading;
      await this.fiveSService.addAuditItem(this.newArea, this.newScores, this.newNotes);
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
      await this.fiveSService.editAuditItem(item.id, this.newArea, this.newScores, this.newNotes);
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
      await this.fiveSService.deleteAuditItem(item.id);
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
  }

  private resetForm() {
    this.newArea = '';
    this.newNotes = '';
    this.newScores = {
      sort: 1,
      setInOrder: 1,
      shine: 1,
      standardize: 1,
      sustain: 1
    };
    this.selectedItemToEdit = null;
  }
}
