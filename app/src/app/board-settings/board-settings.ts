import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MultiSelectModule } from 'primeng/multiselect';
import { type LayoutStep} from '../services/layout-selection.service';
import { ApiService, type HierarchyNodeResponse } from '../services/api.service';

const layoutStep = ['facility', 'room', 'board', 'layout'] as const satisfies LayoutStep[];

interface ChildOption {
  id: number;
  name: string;
}

const mockChildOptionsByType: Record<LayoutStep, ChildOption[]> = {
  facility: [
    { id: 1001, name: 'Mock Room A' },
    { id: 1002, name: 'Mock Room B' },
    { id: 1003, name: 'Mock Room C' },
  ],
  room: [
    { id: 2001, name: 'Mock Board A' },
    { id: 2002, name: 'Mock Board B' },
    { id: 2003, name: 'Mock Board C' },
  ],
  board: [
    { id: 3001, name: 'Mock Layout A' },
    { id: 3002, name: 'Mock Layout B' },
    { id: 3003, name: 'Mock Layout C' },
  ],
  layout: [],
};

@Component({
  selector: 'app-board-settings',
  imports: [CommonModule, FormsModule, MultiSelectModule],
  templateUrl: './board-settings.html',
  styleUrl: './board-settings.scss',
})
export class BoardSettings implements OnInit {
  private route = inject(ActivatedRoute);
  private api = inject(ApiService);

  type: LayoutStep | '' = '';
  id: undefined | number = undefined;

  node: HierarchyNodeResponse | null = null;
  childOptions: ChildOption[] = [];
  selectedChildIds: number[] = [];
  isLoading = false;
  loadError = false;

  get selectedChildren(): ChildOption[] {
    if (this.selectedChildIds.length < 1) {
      return [];
    }

    const selected = new Set(this.selectedChildIds);
    return this.childOptions.filter((option) => selected.has(option.id));
  }

  get childNodeLabel(): string {
    if (this.type === 'facility') {
      return 'rooms';
    }
    if (this.type === 'room') {
      return 'boards';
    }
    if (this.type === 'board') {
      return 'layouts';
    }
    return 'children';
  }

  constructor(private router: Router) {}

  ngOnInit(): void {
    const routeType = (this.route.snapshot.paramMap.get('type') ?? '').toLowerCase();
    const routeId = this.route.snapshot.paramMap.get('id');
    const parsedId = routeId ? Number(routeId) : NaN;

    if (!this.isValidParams(routeType, parsedId)) {
      this.router.navigate(['/select']);
      return;
    }

    this.type = routeType;
    this.id = parsedId;
    this.fetchNodeData(routeType, parsedId);
  }

  private isValidParams(type: string, id: number): type is LayoutStep {
    if (!type || type.length < 1 || isNaN(id)) {
      return false;
    }

    if (!(layoutStep as readonly string[]).includes(type)) {
      return false;
    }

    return Number.isInteger(id) && id > 0;
  }

  private fetchNodeData(type: LayoutStep, id: number): void {
    this.isLoading = true;
    this.loadError = false;
    this.node = null;
    this.childOptions = [];
    this.selectedChildIds = [];

    this.api.getNodeByTypeAndId(type, id).subscribe({
      next: (node) => {
        this.node = node;
        const fetchedChildren = this.extractChildOptions(type, node);
        this.childOptions = fetchedChildren.length > 0 ? fetchedChildren : this.getMockChildOptions(type, id);
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
        this.loadError = true;
      }
    });
  }

  private extractChildOptions(type: LayoutStep, node: HierarchyNodeResponse): ChildOption[] {
    if (type === 'facility' && 'rooms' in node) {
      return node.rooms.map((room) => ({ id: room.id, name: room.name }));
    }

    if (type === 'room' && 'boards' in node) {
      return node.boards.map((board) => ({ id: board.id, name: board.name }));
    }

    if (type === 'board' && 'layouts' in node) {
      return node.layouts.map((layout) => ({ id: layout.id, name: layout.name }));
    }

    return [];
  }

  private getMockChildOptions(type: LayoutStep, id: number): ChildOption[] {
    return mockChildOptionsByType[type].map((option) => ({
      id: option.id + id,
      name: option.name,
    }));
  }
}
