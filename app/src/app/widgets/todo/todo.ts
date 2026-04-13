import { CommonModule } from '@angular/common';
import { Component, inject, input, OnDestroy, OnInit } from '@angular/core';
import { BaseWidget } from 'gridstack/dist/angular';
import { ButtonModule } from 'primeng/button';
import {
  CdkDrag,
  CdkDragDrop,
  CdkDropList,
  CdkDropListGroup,
  moveItemInArray,
  transferArrayItem
} from '@angular/cdk/drag-drop';
import { Subject, takeUntil } from 'rxjs';
import { TodoService } from './service';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { InputGroupModule } from 'primeng/inputgroup'
import { DialogModule } from 'primeng/dialog';
import { SkeletonModule } from 'primeng/skeleton';
import { MultiSelectModule } from 'primeng/multiselect';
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

export interface TodoBoard {
  id: string;
  name: string;
  columns: Column[];
}

export interface Column {
  id: string;
  name: string;
  order: number;
  tasks: Task[];
}

export interface Task {
  id: string;
  title: string;
  description: string;
  order: number;
  createdAt?: Date;
  updatedAt?: Date;
  assignees?: User[];
}

export interface User {
  id: string;
  name: string;
  avatarUrl?: string;
}

@Component({
  selector: 'app-todo',
  standalone: true,
  providers: [TodoService, WidgetLiveUpdatesService],
  imports: [CommonModule, ButtonModule, CdkDropListGroup, CdkDropList, CdkDrag, FormsModule, InputTextModule, InputGroupModule, DialogModule, SkeletonModule, MultiSelectModule],
  templateUrl: './todo.html',
  styleUrl: './todo.scss',
})
export class Todo extends BaseWidget implements OnInit, OnDestroy {
  private todoService = inject(TodoService);
  private liveUpdates = inject(WidgetLiveUpdatesService);
  private destroy$ = new Subject<void>();

  readonly title = input<string>('TODO');
  readonly widgetId = input<string>('default-widget');
  readonly boardId = input<string>('default');

  board: TodoBoard | null = null;
  loadingState = LoadingState.Loading;

  dialogMode = DialogMode.None;
  selectedTaskToEdit: Task | null = null;

  newTaskTitle: string = '';
  newTaskDescription: string = '';
  selectedAssignees: User[] = [];

  availableUsers: User[] = [];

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
    this.todoService.init(this.boardId(), this.widgetId());
    this.availableUsers = await this.todoService.getAvailableUsers();

    this.todoService.board$
      .pipe(takeUntil(this.destroy$))
      .subscribe(board => {
        this.board = board;
        this.loadingState = LoadingState.Idle;
      });

    this.loadData();

    this.liveUpdates.connectForWidget({
      boardId: this.boardId(),
      widgetId: this.widgetId(),
      widgetType: 'todo',
      onUpdate: (payload) => {
        if (payload) this.todoService.setBoard(payload as TodoBoard);
      }
    }).catch(err => console.warn('[Todo] Realtime connection failed', err));
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
    this.liveUpdates.disconnect().catch(() => {});
  }

  async loadData() {
    try {
      this.loadingState = LoadingState.Loading;
      await this.todoService.loadBoard();
    } catch (error) {
      console.error('Failed to load todo board:', error);
      this.loadingState = LoadingState.Error;
    }
  }

  async onTaskMoved(event: CdkDragDrop<Task[]>) {
    const taskId = event.item.data?.id;
    if (!taskId) return;

    if (event.previousContainer === event.container) {
      // Same column - reorder
      moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);
    } else {
      // Different column - transfer
      transferArrayItem(
        event.previousContainer.data,
        event.container.data,
        event.previousIndex,
        event.currentIndex
      );
    }

    try {
      await this.todoService.moveTask(
        taskId,
        event.previousContainer.id,
        event.container.id,
        event.currentIndex
      );
    } catch (error) {
      console.error('Failed to move task:', error);
    }
  }

  async addTask() {
    try {
      this.loadingState = LoadingState.Loading;
      await this.todoService.addTaskToFirstColumn(this.newTaskTitle, this.newTaskDescription, this.selectedAssignees);
      this.resetForm();
      this.dialogMode = DialogMode.None;
    } catch (error) {
      console.error('Failed to add task:', error);
    } finally {
      this.loadingState = LoadingState.Idle;
    }
  }

  editTaskDialog(task: Task) {
    this.selectedTaskToEdit = task;
    this.newTaskTitle = task.title;
    this.newTaskDescription = task.description;
    this.selectedAssignees = task.assignees ? [...task.assignees] : [];
    this.dialogMode = DialogMode.Edit;
  }

  async editTask() {
    const task = this.selectedTaskToEdit;

    if (!task) {
      this.dialogMode = DialogMode.None;
      this.loadingState = LoadingState.Idle;
      this.selectedTaskToEdit = null;
      return;
    }

    try {
      this.loadingState = LoadingState.Loading;
      await this.todoService.editTask(task.id, this.newTaskTitle, this.newTaskDescription, this.selectedAssignees);
      this.resetForm();
      this.dialogMode = DialogMode.None;
    } catch (error) {
      console.error('Failed to edit task:', error);
    } finally {
      this.loadingState = LoadingState.Idle;
    }
  }

  async deleteTask(): Promise<void> {
    const task = this.selectedTaskToEdit;
    if (!task) return;

    try {
      this.loadingState = LoadingState.Loading;
      await this.todoService.deleteTask(task.id);
      this.resetForm();
      this.dialogMode = DialogMode.None;
    } catch (error) {
      console.error('Failed to delete task:', error);
    } finally {
      this.loadingState = LoadingState.Idle;
    }
  }

  onEditDialogClose() {
    this.resetForm();
  }

  private resetForm() {
    this.newTaskTitle = '';
    this.newTaskDescription = '';
    this.selectedAssignees = [];
    this.selectedTaskToEdit = null;
  }
}
