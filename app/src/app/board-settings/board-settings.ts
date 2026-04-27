import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit } from '@angular/core';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { MessageModule } from 'primeng/message';
import { forkJoin, from } from 'rxjs';
import { concatMap, toArray } from 'rxjs/operators';
import { LayoutPreviewComponent } from '../widgets/layout-preview/layout-preview';
import { ApiService, type BoardNode, type LayoutDto } from '../services/api.service';
import { LayoutSelectionService } from '../services/layout-selection.service';

@Component({
  selector: 'app-board-settings',
  standalone: true,
  imports: [CommonModule, ButtonModule, DialogModule, MessageModule, LayoutPreviewComponent, RouterLink],
  templateUrl: './board-settings.html',
  styleUrl: './board-settings.scss',
})
export class BoardSettings implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly layoutSelection = inject(LayoutSelectionService);

  board: BoardNode | null = null;
  availableLayouts: LayoutDto[] = [];
  renameInput = '';
  isRenaming = false;

  isLoading = false;
  loadError = false;
  isSaving = false;
  dialogVisible = false;
  deleteDialogVisible = false;
  isDeleting = false;
  saveError = '';
  saveSuccess = '';

  get canRename(): boolean {
    return !!this.board && !this.isRenaming && !!this.renameInput.trim() && this.renameInput.trim() !== this.board.name;
  }
  selectedLayoutIds: number[] = [];

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const routeType = (params.get('type') ?? 'board').toLowerCase();
      const routeId = Number(params.get('id') ?? this.layoutSelection.getSelectedBoard()?.boardId);

      if (routeType !== 'board' || !Number.isInteger(routeId) || routeId <= 0) {
        this.redirectToSelectedBoard();
        return;
      }

      this.fetchBoardSettings(routeId);
    });
  }

  get currentLayoutIds(): number[] {
    return this.board?.layouts.map((layout) => layout.id) ?? [];
  }

  get currentLayouts(): { id: number; name: string; displayName: string }[] {
    const layouts: { id: number; name: string; displayName: string }[] = [];

    for (const layout of this.availableLayouts) {
      if (layout.id && this.currentLayoutIds.includes(layout.id)) {
        layouts.push({
          id: layout.id,
          name: layout.name,
          displayName: layout.displayName?.trim() || layout.name,
        });
      }
    }

    for (const layout of this.board?.layouts ?? []) {
      if (!layouts.find((item) => item.id === layout.id)) {
        layouts.push({
          id: layout.id,
          name: layout.name,
          displayName: layout.name,
        });
      }
    }

    return layouts;
  }

  get modalLayouts(): LayoutDto[] {
    const layoutsById = new Map<number, LayoutDto>();

    for (const layout of this.availableLayouts) {
      if (Number.isInteger(layout.id)) {
        layoutsById.set(layout.id!, layout);
      }
    }

    for (const layout of this.board?.layouts ?? []) {
      if (!layoutsById.has(layout.id)) {
        layoutsById.set(layout.id, {
          id: layout.id,
          name: layout.name,
          displayName: layout.name,
          widgets: [],
        });
      }
    }

    return [...layoutsById.values()].sort((a, b) =>
      (a.displayName?.trim() || a.name).localeCompare(b.displayName?.trim() || b.name)
    );
  }

  get selectedPreviewCount(): number {
    return this.selectedLayoutIds.length;
  }

  get saveDisabled(): boolean {
    if (this.isSaving) {
      return true;
    }

    if (this.currentLayoutIds.length !== this.selectedLayoutIds.length) {
      return false;
    }

    for (const id of this.currentLayoutIds) {
      if (!this.selectedLayoutIds.includes(id)) {
        return false;
      }
    }

    return true;
  }

  openLayoutDialog(): void {
    this.selectedLayoutIds = [...this.currentLayoutIds];
    this.saveError = '';
    this.saveSuccess = '';
    this.dialogVisible = true;
  }

  closeLayoutDialog(): void {
    this.dialogVisible = false;
    this.selectedLayoutIds = [];
  }

  retryLoad(): void {
    if (this.board?.id) {
      this.fetchBoardSettings(this.board.id);
      return;
    }

    this.redirectToSelectedBoard();
  }

  onSelectedLayoutIdsChange(ids: number[]): void {
    this.selectedLayoutIds = ids;
  }

  confirmSaveLayouts(): void {
    if (!this.board || this.saveDisabled) {
      return;
    }

    this.isSaving = true;
    this.saveError = '';
    this.saveSuccess = '';

    const selectedIds = new Set(this.selectedLayoutIds);
    const changedLayouts = this.modalLayouts.filter((layout) => {
      const boardIds = new Set(layout.boardIds ?? []);
      const hadBoard = boardIds.has(this.board!.id);
      const shouldHaveBoard = layout.id !== undefined && selectedIds.has(layout.id);
      return hadBoard !== shouldHaveBoard;
    });

    from(changedLayouts)
      .pipe(
        concatMap((layout) =>
          this.api.updateLayout(layout.name, {
            id: layout.id,
            name: layout.name,
            displayName: layout.displayName,
            boardIds: this.getUpdatedBoardIds(layout, selectedIds),
            widgets: layout.widgets,
          })
        ),
        toArray()
      )
      .subscribe({
        next: () => {
          const boardId = this.board!.id;

          this.isSaving = false;
          this.dialogVisible = false;
          this.saveSuccess = 'Board layouts updated.';
          this.fetchBoardSettings(boardId, true); 
          this.router.navigate(['/select']);
        },
        error: (error: unknown) => {
          this.isSaving = false;
          this.saveError = this.getSaveErrorMessage(error);
        },
      });
  }

  renameBoard(): void {
    if (!this.board) {
      return;
    }

    const name = this.renameInput.trim();
    if (!name || name === this.board.name) {
      return;
    }

    this.isRenaming = true;
    this.saveError = '';
    this.saveSuccess = '';

    this.api.updateBoard(this.board.id, {name}).subscribe({
      next: (updatedBoard) => {
        this.board = updatedBoard;
        this.renameInput = updatedBoard.name;
        this.layoutSelection.setSelectedBoard({id: String(updatedBoard.id), name: updatedBoard.name});
        this.saveSuccess = 'Board renamed';
        this.isRenaming = false;
      },
      error: (error: unknown) => {
        this.isRenaming = false;
        this.saveError = this.getSaveErrorMessage(error);
      },
    });
  }

  openDeleteDialog(): void {
    this.deleteDialogVisible = true;
    this.saveError = '';
    this.saveSuccess = '';
  }

  closeDeleteDialog(): void {
    this.deleteDialogVisible = false;
  }

  confirmDeleteBoard(): void {
    if (!this.board) {
      return;
    }

    this.isDeleting = true;
    this.saveError = '';
    this.saveSuccess = '';

    this.api.deleteBoard(this.board.name).subscribe({
      next: () => {
        this.isDeleting = false;
        this.deleteDialogVisible = false;
        this.layoutSelection.setSelectedBoard(null);
        this.router.navigate(['/select']);
      },
      error: (error: unknown) => {
        this.isDeleting = false;
        this.saveError = this.getSaveErrorMessage(error);
      },
    });
  }

private fetchBoardSettings(boardId: number, preserveMessage = false): void {
  this.isLoading = true;
  this.loadError = false;
  this.board = null;
  this.availableLayouts = [];
  this.selectedLayoutIds = []; // Nollställ i början

  if (!preserveMessage) {
    this.saveError = '';
    this.saveSuccess = '';
  }
  

  forkJoin({
    board: this.api.getNodeByTypeAndId<BoardNode>('board', boardId),
    layouts: this.api.getLayouts(),
  }).subscribe({
    next: ({ board, layouts }) => {
      this.board = board;
      this.renameInput = board.name;
      this.availableLayouts = layouts;
      
      // FIX: Initiera valda layouts direkt när datan har landat
      this.selectedLayoutIds = board.layouts.map(l => l.id);
      
      this.layoutSelection.setSelectedBoard({ id: String(board.id), name: board.name });
      this.isLoading = false;
    },
    error: () => {
      this.isLoading = false;
      this.loadError = true;
    },
  });
  
}

  private redirectToSelectedBoard(): void {
    const selectedBoard = this.layoutSelection.getSelectedBoard();
    if (selectedBoard?.boardId) {
      this.router.navigate(['/board-settings', 'board', selectedBoard.boardId]);
      return;
    }

    this.router.navigate(['/select']);
  }

  private getSaveErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const backendMessage =
        typeof error.error === 'string'
          ? error.error
          : typeof error.error?.message === 'string'
            ? error.error.message
            : '';

      if (backendMessage) {
        return backendMessage;
      }

      if (error.status > 0) {
        return `Could not save layouts to this board. (${ error.status })`;
      }
    }

    return 'Could not save layouts to this board.';
  }

  private getUpdatedBoardIds(layout: LayoutDto, selectedIds: Set<number>): number[] {
    const currentBoardIds = new Set(layout.boardIds ?? []);

    if (layout.id !== undefined && selectedIds.has(layout.id)) {
      currentBoardIds.add(this.board!.id);
    } else {
      currentBoardIds.delete(this.board!.id);
    }

    return [...currentBoardIds];
  }
}
