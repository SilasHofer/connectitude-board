import { CommonModule } from '@angular/common';
import { Component, EventEmitter, inject, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { StepperModule } from 'primeng/stepper';
import { Subscription } from 'rxjs';
import { ApiService, NavigationTree } from '../services/api.service';
import { LayoutSelectionService } from '../services/layout-selection.service';
import { OpenLayoutsService } from '../services/localstorage.service';
import { PermissionService } from '../services/permission.service';
import { APP_PERMISSIONS } from '../services/permissions';
import { AddNavigationPoint, LayoutStep } from '../add-navigation-point/add-navigation-point';

@Component({
  selector: 'app-choose-layout',
  imports: [ButtonModule, MessageModule, StepperModule, CommonModule, AddNavigationPoint],
  templateUrl: './choose-layout.html',
  styleUrl: './choose-layout.scss',
})
export class ChooseLayout implements OnInit, OnDestroy {
  @Input() selectionOnly = false;
  @Input() navigateOnLayoutSelect = true;
  @Output() layoutSelected = new EventEmitter<{ id: string; name: string }>();

  isEditMode = false;
  selectedFacility: any = null;
  selectedRoom: any = null;
  selectedBoard: any = null;
  selectedLayout: any = null;
  activeNewType: LayoutStep | null = null;
  stepperValue = 1;

  editingItem: any = null;

  private selectionSub!: Subscription;
  isLoading = true;
  loadError = false;

  private hasLoadedTree = false;

  data: NavigationTree = {facilities: []};

  permissionService = inject(PermissionService);
  protected readonly APP_PERMISSIONS = APP_PERMISSIONS;

  constructor(
    private layoutSelectionService: LayoutSelectionService,
    private api: ApiService,
    private router: Router,
    private openLayoutsService: OpenLayoutsService
  ) {
  }

  ngOnInit(): void {
    this.fetchNavigationTree();

    this.selectionSub = this.layoutSelectionService.selection$.subscribe(() => {
      this.syncState();
    });
  }

  ngOnDestroy(): void {
    this.selectionSub.unsubscribe();
  }

  retryLoad(): void {
    this.fetchNavigationTree();
  }

  get isStepperDisabled(): boolean {
    return this.isLoading || this.loadError;
  }

  showNewForm(type: LayoutStep): void {
    if (this.selectionOnly) {
      return;
    }
    this.activeNewType = type;
    this.editingItem = null;
    this.isEditMode = false;
  }

  hideNewForm(): void {
    this.activeNewType = null;
    this.editingItem = null;
    this.isEditMode = false;
  }


  private fetchNavigationTree(): void {
    this.isLoading = true;
    this.loadError = false;

    this.api.getNavigationTree().subscribe({
      next: (tree) => {
        this.data = tree;
        this.hasLoadedTree = true;
        this.isLoading = false;
        this.syncState();
      },
      error: () => {
        this.data = {facilities: []};
        this.hasLoadedTree = false;
        this.loadError = true;
        this.isLoading = false;
      }
    });
  }

  private syncState(): void {
    if (!this.hasLoadedTree || this.loadError) {
      return;
    }

    this.selectedFacility = this.getSelectedFacility();
    this.selectedRoom = this.getSelectedRoom();
    this.selectedBoard = this.getSelectedBoard();
    this.selectedLayout = this.getSelectedLayout();

    if (this.selectedBoard) {
      this.openLayoutsService.set(
        (this.selectedBoard.layouts ?? []).map((l: any) => ({ id: String(l.id), name: l.name }))
      );
    }

    if (this.resetIfSelectionMissing()) {
      return;
    }

    if (this.selectedLayout) {
      this.stepperValue = 4;
    } else if (this.selectedBoard) {
      this.stepperValue = 3;
    } else if (this.selectedRoom) {
      this.stepperValue = 2;
    } else {
      this.stepperValue = 1;
    }
    if (this.pendingSelection) {
      const {type, name} = this.pendingSelection;
      this.pendingSelection = null;
      this.autoSelect(type, name);
    }
  }

  startEdit(type: LayoutStep, item: any) {
    if (this.selectionOnly) {
      return;
    }
    this.activeNewType = type;
    this.editingItem = item;
    this.isEditMode = true;
  }

  private autoSelect(type: LayoutStep, name: string): void {
    const fakeCallback = (step: number) => {
      this.stepperValue = step;
    };

    switch (type) {
      case 'facility': {
        const item = this.data.facilities.find(f => f.name === name);
        if (item) this.selectFacility(item, fakeCallback);
        break;
      }
      case 'room': {
        const item = this.selectedFacility?.rooms.find((r: any) => r.name === name);
        if (item) this.selectRoom(item, fakeCallback);
        break;
      }
      case 'board': {
        const item = this.selectedRoom?.boards.find((b: any) => b.name === name);
        if (item) this.selectBoard(item, fakeCallback);
        break;
      }
      case 'layout': {
        const item = this.selectedBoard?.layouts.find((l: any) => l.name === name);
        if (item) this.selectLayout(item);
        break;
      }
    }
  }

  private resetIfSelectionMissing(): boolean {
    const selectedFacilityId = this.layoutSelectionService.getSelectedFacility();
    if (selectedFacilityId) {
      const facilityExists = this.data.facilities.some((facility) => facility.id === selectedFacilityId.facilityId);
      if (!facilityExists) {
        this.stepperValue = this.layoutSelectionService.resetFromStep('facility');
        return true;
      }
    }

    const selectedRoomId = this.layoutSelectionService.getSelectedRoom();
    if (selectedRoomId) {
      const roomExists = this.data.facilities.some((facility) =>
        facility.rooms.some((room: any) => room.id === selectedRoomId.roomId)
      );
      if (!roomExists) {
        this.stepperValue = this.layoutSelectionService.resetFromStep('room');
        return true;
      }
    }

    const selectedBoardId = this.layoutSelectionService.getSelectedBoard();
    if (selectedBoardId) {
      const boardExists = this.data.facilities.some((facility) =>
        facility.rooms.some((room: any) =>
          room.boards.some((board: any) => board.id === selectedBoardId.boardId)
        )
      );
      if (!boardExists) {
        this.stepperValue = this.layoutSelectionService.resetFromStep('board');
        return true;
      }
    }

    const selectedLayoutId = this.layoutSelectionService.getSelectedLayout();
    if (selectedLayoutId) {
      const layoutExists = this.data.facilities.some((facility) =>
        facility.rooms.some((room: any) =>
          room.boards.some((board: any) =>
            board.layouts.some((layout: any) => layout.id === selectedLayoutId.layoutId)
          )
        )
      );
      if (!layoutExists) {
        this.stepperValue = this.layoutSelectionService.resetFromStep('layout');
        return true;
      }
    }

    return false;
  }

  get rooms() {
    return this.selectedFacility?.rooms ?? [];
  }

  get boards() {
    return this.selectedRoom?.boards ?? [];
  }

  get layouts() {
    return this.selectedBoard?.layouts ?? [];
  }

  getSelectedFacility() {
    const selectedFacilityId = this.layoutSelectionService.getSelectedFacility();
    if (!selectedFacilityId) return null;
    return this.data.facilities.find((f) => f.id === selectedFacilityId.facilityId) ?? null;
  }

  getSelectedRoom() {
    const selectedRoomId = this.layoutSelectionService.getSelectedRoom();
    if (!selectedRoomId || !this.selectedFacility) return null;
    return this.selectedFacility.rooms.find((r: any) => r.id === selectedRoomId.roomId) ?? null;
  }

  getSelectedBoard() {
    const selectedBoardId = this.layoutSelectionService.getSelectedBoard();
    if (!selectedBoardId || !this.selectedRoom) return null;
    return this.selectedRoom.boards.find((b: any) => b.id === selectedBoardId.boardId) ?? null;
  }

  getSelectedLayout() {
    const selectedLayoutId = this.layoutSelectionService.getSelectedLayout();
    if (!selectedLayoutId || !this.selectedBoard) return null;
    return this.selectedBoard.layouts.find((l: any) => l.id === selectedLayoutId.layoutId) ?? null;
  }

  selectFacility(facility: any, activateCallback: (step: number) => void) {
    this.selectedFacility = facility;
    this.selectedRoom = null;
    this.selectedBoard = null;
    this.selectedLayout = null;

    this.layoutSelectionService.setSelectedFacility(facility);
    this.layoutSelectionService.setSelectedRoom(null);
    this.layoutSelectionService.setSelectedBoard(null);
    this.layoutSelectionService.setSelectedLayout(null);

    this.openLayoutsService.remove();

    this.stepperValue = 2;
    activateCallback(2);
  }

  selectRoom(room: any, activateCallback: (step: number) => void) {
    this.selectedRoom = room;
    this.selectedBoard = null;
    this.selectedLayout = null;

    this.layoutSelectionService.setSelectedRoom(room);
    this.layoutSelectionService.setSelectedBoard(null);
    this.layoutSelectionService.setSelectedLayout(null);

    this.openLayoutsService.remove();

    this.stepperValue = 3;
    activateCallback(3);
  }

  selectBoard(board: any, activateCallback: (step: number) => void) {
    this.selectedBoard = board;
    this.selectedLayout = null;

    const openLayouts = this.selectedBoard?.layouts ?? []
    this.openLayoutsService.remove();
    this.openLayoutsService.set(openLayouts.map((l: any) => ({id: l.id, name: l.name})));

    this.layoutSelectionService.setSelectedBoard(board);
    this.layoutSelectionService.setSelectedLayout(null);

    this.stepperValue = 4;
    activateCallback(4);
  }

  openBoardSettings(board: any): void {
    if (this.selectionOnly) {
      return;
    }
    this.selectedBoard = board;
    this.selectedLayout = null;

    this.layoutSelectionService.setSelectedBoard(board);
    this.layoutSelectionService.setSelectedLayout(null);

    this.router.navigate(['/board-settings', 'board', board.id]);
  }

  selectLayout(layout: any) {
    this.selectedLayout = layout;
    this.layoutSelectionService.setSelectedLayout(layout);
    const selectedLayout = {
      id: String(layout.id),
      name: layout.name || ('Layout ' + layout.id),
    };

    if (this.navigateOnLayoutSelect) {
      this.router.navigate([`/dashboard/${ layout.id }`]);
      return;
    }

    this.layoutSelected.emit(selectedLayout);
  }

  private pendingSelection: { type: LayoutStep, name: string } | null = null;

  onItemAdded(event: { type: LayoutStep, name: string }): void {
    this.pendingSelection = event;
    this.fetchNavigationTree();
  }

  onItemDeleted(event: { type: LayoutStep, name: string }): void {
    switch (event.type) {
      case 'facility':
        this.layoutSelectionService.setSelectedFacility(null);
        this.layoutSelectionService.setSelectedRoom(null);
        this.layoutSelectionService.setSelectedBoard(null);
        this.layoutSelectionService.setSelectedLayout(null);
        this.selectedFacility = null;
        this.selectedRoom = null;
        this.selectedBoard = null;
        this.selectedLayout = null;
        break;
      case 'room':
        this.layoutSelectionService.setSelectedRoom(null);
        this.layoutSelectionService.setSelectedBoard(null);
        this.layoutSelectionService.setSelectedLayout(null);
        this.selectedRoom = null;
        this.selectedBoard = null;
        this.selectedLayout = null;
        break;
      case 'board':
        this.layoutSelectionService.setSelectedBoard(null);
        this.layoutSelectionService.setSelectedLayout(null);
        this.selectedBoard = null;
        this.selectedLayout = null;
        break;
      case 'layout':
        this.layoutSelectionService.setSelectedLayout(null);
        this.selectedLayout = null;
        break;
    }
    this.hideNewForm();
    this.fetchNavigationTree();
  }

  onItemRemovedFromBoard(event: { type: LayoutStep, name: string }): void {
    this.layoutSelectionService.setSelectedLayout(null);
    this.selectedLayout = null;
    this.hideNewForm();
    this.fetchNavigationTree();
  }
}
