import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, NavigationEnd } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DockModule } from 'primeng/dock';
import { RadioButtonModule } from 'primeng/radiobutton';
import { TooltipModule } from 'primeng/tooltip';
import { MenuItem } from 'primeng/api';
import { Subscription } from 'rxjs';
import { filter } from 'rxjs/operators';
import { WidgetDeleteService } from '../../services/widget-delete.service';
import { EventEmitter,Output } from '@angular/core';

@Component({
    selector: 'app-sidebar',
    templateUrl: './sidebar.html',
    styleUrl: './sidebar.scss',
    standalone: true,
    imports: [DockModule, RadioButtonModule, TooltipModule, FormsModule, RouterLink, CommonModule]
})
export class Sidebar implements OnInit, OnDestroy {
  @Output() saveLayout = new EventEmitter<void>();
  @Output() loadLayout = new EventEmitter<void>();
  items: MenuItem[] = [];

  isCollapsed = true;

  private routerSub!: Subscription;

  constructor(private router: Router, private widgetDeleteService: WidgetDeleteService) {}

  ngOnInit() {
    // Close sidebar on every route change
    this.routerSub = this.router.events
      .pipe(filter(e => e instanceof NavigationEnd))
      .subscribe(() => {
        this.isCollapsed = true;
      });
    this.items = [

    {
      label: '',
      icon: '/icons/Addwidgeticon.png',
      routerLink: '/add_widget'
    },
    // {
    //   label: 'Save',
    //   icon: '/icons/Saveicon.png',
    //   routerLink: '/save'
    // },
    // {
    //   label: 'Layout',
    //   icon: '/icons/Layouticon.png',
    //   routerLink: '/layout'
    // },
    {
      label: 'Lock',
      icon: '/icons/Lockicon.png',
      routerLink: '/lock'
    },

    ];
  }

  toggleSidebar() {
    this.isCollapsed = !this.isCollapsed;
  }

  onDeleteClick() {
    this.widgetDeleteService.requestDelete();
  }

  ngOnDestroy() {
    this.routerSub?.unsubscribe();
  }
  onSaveClick() {
    this.saveLayout.emit();
  }

  onLoadClick() {
    this.loadLayout.emit();
  }
}
