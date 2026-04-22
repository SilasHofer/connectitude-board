import { CommonModule } from '@angular/common';
import { FormControl, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Component, EventEmitter, inject, Input, OnChanges, OnInit, Output } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ButtonGroupModule } from 'primeng/buttongroup';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { MultiSelectModule } from 'primeng/multiselect';
import { ApiService } from '../services/api.service';
import { LayoutSelectionService } from '../services/layout-selection.service';
import { PermissionService } from '../services/permission.service';
import { WarningPopup } from '../components/warning-popup/warning-popup';

export type LayoutStep = 'facility' | 'room' | 'board' | 'layout';

interface ChildOption {
  id: number;
  name: string;
}

@Component({
  selector: 'app-add-navigation-point',
  standalone: true,
  imports: [CommonModule, FormsModule, MultiSelectModule, ReactiveFormsModule, MessageModule, ButtonModule, ButtonGroupModule, WarningPopup],
  templateUrl: './add-navigation-point.html',
  styleUrl: './add-navigation-point.scss',
})
export class AddNavigationPoint implements OnInit, OnChanges {
  @Input() type: LayoutStep | '' = '';

  constructor(
    private layoutSelection: LayoutSelectionService,
  ) {
  }

  @Input() editMode = false;
  @Input() existingItem: { id: number; name: string } | null = null;
  @Input() showDelete = false;

  @Output() formClosed = new EventEmitter<void>();
  @Output() itemAdded = new EventEmitter<{ type: LayoutStep, name: string }>();
  @Output() itemDeleted = new EventEmitter<{ type: LayoutStep, name: string }>();
  @Output() itemRemovedFromBoard = new EventEmitter<{ type: LayoutStep, name: string }>();

  private route = inject(ActivatedRoute);
  private api = inject(ApiService);
  private permissionService = inject(PermissionService);

  nameError = false;
  showDeleteConfirm = false;

  showRemoveFromBoardConfirm = false;

  nameControl = new FormControl('', Validators.required);

  childOptions: ChildOption[] = [];
  selectedChildIds: number[] = [];

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      this.loadChildren();
    });
  }

  ngOnChanges() {
    this.loadChildren();

    if (this.editMode && this.existingItem) {
      this.nameControl.setValue(this.existingItem.name);
    } else {
      this.nameControl.reset();
    }

    this.selectedChildIds = [];
    this.showDeleteConfirm = false;
    this.showRemoveFromBoardConfirm = false;
  }


  loadChildren() {
    if (!this.type) return;

    this.api.getNavigationTree().subscribe(tree => {
      switch (this.type) {

        case 'facility':
          // show ALL rooms from ALL facilities
          this.childOptions = tree.facilities.flatMap(f =>
            f.rooms.map(r => ({
              id: Number(r.id),
              name: r.name
            }))
          );
          break;

        case 'room':
          // show ALL boards
          this.childOptions = tree.facilities.flatMap(f =>
            f.rooms.flatMap(r =>
              r.boards.map(b => ({
                id: Number(b.id),
                name: b.name
              }))
            )
          );
          break;

        case 'board':
          // show ALL layouts
          this.childOptions = tree.facilities.flatMap(f =>
            f.rooms.flatMap(r =>
              r.boards.flatMap(b =>
                b.layouts.map(l => ({
                  id: Number(l.id),
                  name: l.name
                }))
              )
            )
          );
          break;

        case 'layout':
          this.childOptions = [];
          break;
      }
    });
  }

  get selectedChildren(): ChildOption[] {
    return this.childOptions.filter(opt =>
      this.selectedChildIds.includes(opt.id)
    );
  }

  get childNodeLabel(): string {
    const map: Record<LayoutStep, string> = {
      facility: 'rooms',
      room: 'boards',
      board: 'layouts',
      layout: 'children'
    };
    return this.type ? map[this.type] : 'children';
  }

  get canRemoveFromBoard(): boolean {
    return this.editMode && this.type === 'layout' && !!this.existingItem;
  }

  get canDeletePermanently(): boolean {
    return this.editMode && this.type === 'layout' && !!this.existingItem
      && this.permissionService.canDeleteLayouts();
  }

  get canDelete(): boolean {
    if (!this.editMode || !this.existingItem) return false;
    if (this.type === 'layout') return false;
    return this.showDelete;
  }

  get deleteConfirmMessage(): string {
    const childMap: Record<LayoutStep, string> = {
      facility: 'all rooms and boards within it',
      room: 'all boards within it',
      board: 'all items within it',
      layout: 'this layout',
    };
    const detail = this.type ? childMap[this.type as LayoutStep] : 'this item';
    return `Are you sure you want to delete this ${this.type}? This will also permanently delete ${detail}.`;
  }

  onCancelClick() {
    this.nameControl.reset();
    this.selectedChildIds = [];
    this.formClosed.emit();
  }

  requestDelete() {
    this.showDeleteConfirm = true;
  }

  cancelDelete() {
    this.showDeleteConfirm = false;
  }

  requestRemoveFromBoard() {
    this.showRemoveFromBoardConfirm = true;
  }

  cancelRemoveFromBoard() {
    this.showRemoveFromBoardConfirm = false;
  }

  deleteNavigationPoint() {
    if (!this.existingItem || !this.type) {
      this.showDeleteConfirm = false;
      return;
    }

    const delete$ = this.type === 'layout'
      ? this.api.deleteLayout(this.existingItem.id)
      : this.api.deleteNavigationPoint(this.type as 'facility' | 'room' | 'board', this.existingItem.id);

    delete$.subscribe({
      next: () => {
        this.showDeleteConfirm = false;
        this.itemDeleted.emit({ type: this.type as LayoutStep, name: this.existingItem!.name });
        this.formClosed.emit();
      },
      error: err => {
        this.showDeleteConfirm = false;
        console.error(err);
      }
    });
  }

  removeFromBoard() {
    if (!this.existingItem) {
      this.showRemoveFromBoardConfirm = false;
      return;
    }

    const currentBoardId = Number(this.layoutSelection.getSelectedBoard()?.boardId);
    if (!currentBoardId) {
      this.showRemoveFromBoardConfirm = false;
      return;
    }

    this.api.getLayout(this.existingItem.name).subscribe({
      next: (layout) => {
        const updatedBoardIds = (layout.boardIds ?? []).filter(id => id !== currentBoardId);
        this.api.updateLayout(this.existingItem!.name, { ...layout, boardIds: updatedBoardIds })
          .subscribe({
            next: () => {
              this.showRemoveFromBoardConfirm = false;
              this.itemRemovedFromBoard.emit({ type: this.type as LayoutStep, name: this.existingItem!.name });
              this.formClosed.emit();
            },
            error: err => {
              this.showRemoveFromBoardConfirm = false;
              console.error(err);
            }
          });
      },
      error: err => {
        this.showRemoveFromBoardConfirm = false;
        console.error(err);
      }
    });
  }

  addNavigationPoint() {
    if (this.nameControl.invalid || !this.type) {
      this.nameControl.markAsTouched();
      return;
    }

    const name = this.nameControl.value?.trim();
    if (!name) {
      this.nameControl.markAsTouched();
      return;
    }

    // Reset error at start
    this.nameError = false;

    if (this.editMode && this.existingItem) {
      this.api.updateNavigationPoint(this.type, this.existingItem.id, {name})
        .subscribe({
          next: res => {
            this.itemAdded.emit({type: this.type as LayoutStep, name: name!});
            this.formClosed.emit();
          },
          error: err => {
            if (err.status === 409) {
              this.nameError = true; // show name error
            } else {
              console.error(err);
            }
          }
        });
      return;
    }

    if (this.type === 'layout') {
      const boardId = this.layoutSelection.getSelectedBoard()?.boardId;
      this.api.createLayout({name, widgets: []}).subscribe({
        next: (created) => {
          const layoutId = created.id?.toString();
          if (!layoutId || !boardId) {
            this.nameControl.reset();
            this.itemAdded.emit({type: 'layout', name});
            this.formClosed.emit();
            return;
          }
          this.api.updateBoardLayout(layoutId, boardId).subscribe({
            next: () => {
              this.nameControl.reset();
              this.itemAdded.emit({type: 'layout', name});
              this.formClosed.emit();
            },
            error: err => console.error('Failed to link layout to board', err)
          });
        },
        error: err => {
          if (err.status === 409) this.nameError = true;
          else console.error(err);
        }
      });
      return;
    }

    let body: any;

    switch (this.type) {
      case 'facility':
        body = {name, companyId: null};
        break;
      case 'room':
        body = {name, facilityId: this.layoutSelection.getSelectedFacility()?.facilityId};
        break;
      case 'board':
        body = {name, roomId: this.layoutSelection.getSelectedRoom()?.roomId};
        break;
    }

    this.api.addNewNavigationPoint(this.type, body).subscribe({
      next: res => {
        this.nameControl.reset();
        this.selectedChildIds = [];
        this.itemAdded.emit({type: this.type as LayoutStep, name: name!});
        this.formClosed.emit();
      },
      error: err => {
        if (err.status === 409) {
          this.nameError = true;
        } else {
          console.error('Error:', err);
        }
      }
    });
  }
}
