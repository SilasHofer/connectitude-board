import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormControl, Validators } from '@angular/forms';
import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MultiSelectModule } from 'primeng/multiselect';
import { ApiService, type HierarchyNodeResponse } from '../services/api.service';
import { LayoutSelectionService } from '../services/layout-selection.service';

export type LayoutStep = 'facility' | 'room' | 'board' | 'layout';

interface ChildOption {
  id: number;
  name: string;
}

@Component({
  selector: 'app-add-navigation-point',
  standalone: true,
  imports: [CommonModule, FormsModule, MultiSelectModule, ReactiveFormsModule],
  templateUrl: './add-navigation-point.html',
  styleUrl: './add-navigation-point.scss',
})
export class AddNavigationPoint implements OnInit {

    constructor(
    private layoutSelection: LayoutSelectionService,
  ) {}

  private route = inject(ActivatedRoute);
  private api = inject(ApiService);

  type: LayoutStep | '' = '';

  nameControl = new FormControl('', Validators.required);

  childOptions: ChildOption[] = [];
  selectedChildIds: number[] = [];

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      this.type = params.get('type') as LayoutStep;
      this.loadChildren();
    });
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
  onCancelClick() {
    // Clear the input field and selected children
    this.nameControl.reset();
    this.selectedChildIds = [];
  }

  addNavigationPoint() {
    if (this.nameControl.invalid || !this.type) {
      this.nameControl.markAsTouched();
      return;
    }

    const name = this.nameControl.value;

    let body: any;

    switch (this.type) {
      case 'facility':
        body = {
          name,
          companyId: null // RIght now no company support, so hardcoding to null
        };
        break;

      case 'room':
        body = {
          name,
          facilityId: this.layoutSelection.getSelectedFacility()?.facilityId
        };
        break;

      case 'board':
        body = {
          name,
          roomId: this.layoutSelection.getSelectedRoom()?.roomId
        };
        break;

      case 'layout':
        body = {
          name,
          boardId: this.layoutSelection.getSelectedBoard()?.boardId
        };
        break;
    }

    this.api.addNewNavigationPoint(this.type, body).subscribe({
      next: res => console.log('Success:', res),
      error: err => console.error('Error:', err)
    });
  }
} 