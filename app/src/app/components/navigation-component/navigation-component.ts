import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { LayoutActionsService } from '../../services/layout-actions.service';
import { LayoutSelectionService, LayoutStep } from '../../services/layout-selection.service';

interface EventItem {
  status: string;
  icon: string;
  step: LayoutStep;
}

@Component({
  selector: 'app-navigation-component',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './navigation-component.html',
  styleUrl: './navigation-component.scss',
})
export class NavigationComponent implements OnInit, OnDestroy {
  isSidebarOpen = false;
  private sub!: Subscription;
  private selectionSub!: Subscription;

  activeIndex = 0;
  completedSteps: boolean[] = [];

  // Default fallback labels
  private readonly defaultLabels: Record<LayoutStep, string> = {
    facility: 'Chose Facility',
    room: 'Chose Room',
    board: 'Chose Board',
    layout: 'Chose Layout',
  };

  events: EventItem[] = [
    { status: 'Chose Facility', icon: '/icons/building.png',  step: 'facility' },
    { status: 'Chose Room',     icon: '/icons/room.png',      step: 'room'     },
    { status: 'Chose Board',    icon: '/icons/board.png',     step: 'board'    },
    { status: 'Chose Layout',   icon: '/icons/layoutnav.png', step: 'layout'   },
  ];

  private readonly stepOrder: LayoutStep[] = ['facility', 'room', 'board', 'layout'];

  constructor(
    private actions: LayoutActionsService,
    private layoutSelection: LayoutSelectionService,
    private router: Router
  ) {}

  ngOnInit() {
    this.sub = this.actions.isCollapsed$.subscribe(
      (collapsed) => (this.isSidebarOpen = !collapsed)
    );

    this.selectionSub = this.layoutSelection.selection$.subscribe(() => {
      this.refreshState();
    });

    // Initial state
    this.refreshState();
  }

  //  MAIN STATE UPDATE
  private refreshState(): void {
    // Update dynamic labels
    this.events.forEach(event => {
      event.status = this.getStepStatus(event.step);
    });

    // Update completion + active step
    this.completedSteps = this.events.map((_, i) => this.isStepCompleted(i));
    this.activeIndex = this.resolveActiveIndex();
  }

  // Dynamic label logic
  private getStepStatus(step: LayoutStep): string {
    switch (step) {
      case 'facility':
        return this.layoutSelection.getSelectedFacility()?.facilityName
          ?? this.defaultLabels.facility;

      case 'room':
        return this.layoutSelection.getSelectedRoom()?.roomName
          ?? this.defaultLabels.room;

      case 'board':
        return this.layoutSelection.getSelectedBoard()?.boardName
          ?? this.defaultLabels.board;

      case 'layout':
        return this.layoutSelection.getSelectedLayout()?.layoutName
          ?? this.defaultLabels.layout;
    }
  }

  // Completion logic (based on actual data)
  isStepCompleted(index: number): boolean {
    const step = this.events[index].step;

    switch (step) {
      case 'facility': return !!this.layoutSelection.getSelectedFacility();
      case 'room':     return !!this.layoutSelection.getSelectedRoom();
      case 'board':    return !!this.layoutSelection.getSelectedBoard();
      case 'layout':   return !!this.layoutSelection.getSelectedLayout();
    }
  }

  private resolveActiveIndex(): number {
    for (let i = this.stepOrder.length - 1; i >= 0; i--) {
      if (this.completedSteps[i]) return i;
    }
    return 0;
  }

  handleNavigation(index: number): void {
    this.layoutSelection.resetAfterStep(this.events[index].step);
    this.router.navigate(['/select']);
  }

  ngOnDestroy() {
    this.sub.unsubscribe();
    this.selectionSub.unsubscribe();
  }
}