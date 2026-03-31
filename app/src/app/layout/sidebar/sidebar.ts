import { Component, OnInit, OnDestroy, inject } from '@angular/core';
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
import { LayoutActionsService } from '../../services/layout-actions.service';
import { EventEmitter,Output } from '@angular/core';
import { NavigationComponent } from '../../components/navigation-component/navigation-component';
import { skip } from 'rxjs/operators';
import { PermissionService } from '../../services/permission.service';
import { APP_PERMISSIONS } from '../../services/permissions';

@Component({
    selector: 'app-sidebar',
    templateUrl: './sidebar.html',
    styleUrl: './sidebar.scss',
    standalone: true,
    imports: [NavigationComponent,  DockModule, RadioButtonModule, TooltipModule, FormsModule, RouterLink, CommonModule]
})
export class Sidebar implements OnInit, OnDestroy {
  @Output() saveLayout = new EventEmitter<void>();
  @Output() loadLayout = new EventEmitter<void>();
  items: MenuItem[] = [];

  isCollapsed = true;
  lockRoute = "icons/play.png";
  Locktext = "Production Mode";

  private routerSub!: Subscription;

  permissionService = inject(PermissionService);
  protected readonly APP_PERMISSIONS = APP_PERMISSIONS;

  constructor(
    private router: Router,
    private widgetDeleteService: WidgetDeleteService,
    public actions: LayoutActionsService
  ) {}

  toggleSidebar() {
    this.isCollapsed = !this.isCollapsed;
    this.actions.setCollapsed(this.isCollapsed);
  }

  ngOnInit() {
    // Close sidebar on every route change
    this.routerSub = this.router.events
      .pipe(filter(e => e instanceof NavigationEnd))
      .subscribe(() => {
        if (!this.isCollapsed) {
          this.toggleSidebar();
        }
      });
    this.items = [
      {
        label: 'Add Widget',
        icon: '/icons/Addwidgeticon.png',
        routerLink: '/add-widget',
        css: 'add-widget',
        requiredPermissions: [APP_PERMISSIONS.layoutEdit]
      },
      {
        label: 'Save Layout',
        icon: '/icons/Saveicon.png',
        clickAction: () => this.onSaveClick(),
        requiredPermissions: [APP_PERMISSIONS.layoutEdit],
      },
      {
        label: 'Load Layout',
        icon: '/icons/Layouticon.png',
        clickAction: () => this.onLoadClick(),
        requiredPermissions: [APP_PERMISSIONS.layoutView]
      },
    ];
  }

  onDeleteClick() {
    this.widgetDeleteService.requestDelete();
  }

  onLockClick() {
    this.actions.triggerLock();
  }

  ngOnDestroy() {
    this.routerSub?.unsubscribe();
  }

  onSaveClick() {
    console.log('SAVE CLICKED');
    this.saveLayout.emit();
  }

  onLoadClick() {
    this.loadLayout.emit();
  }


}