import {Component} from '@angular/core';
import {Router, RouterOutlet} from '@angular/router';
import {CommonModule} from '@angular/common';
import {Navbar} from './navbar/navbar';
import {Sidebar} from './sidebar/sidebar';
import {LayoutActionsService} from '../services/layout-actions.service';
import {PendingWidgetService} from '../services/pending-widget.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterOutlet, CommonModule, Navbar, Sidebar],
  templateUrl: './layout.html',
  styleUrl: './layout.scss',
})
export class LayoutComponent {
  constructor(
    public actions: LayoutActionsService,
    private readonly router: Router,
    private readonly pendingWidgetService: PendingWidgetService,
  ) {
  }

  isDashboardRoute(): boolean {
    return this.router.url.startsWith('/dashboard');
  }

  handleSaveLayout() {
    if (this.isDashboardRoute()) {
      this.actions.triggerSave();
      return;
    }
    const lastId = this.pendingWidgetService.getLastLayoutId();
    if (lastId) {
      this.router.navigate(['/dashboard', lastId], { queryParams: { openSaveModal: 'true' } });
    }
  }

  handleLoadLayout() {
    if (this.isDashboardRoute()) {
      this.actions.triggerLoad();
      return;
    }
    const lastId = this.pendingWidgetService.getLastLayoutId();
    if (lastId) {
      this.router.navigate(['/dashboard', lastId], { queryParams: { openLoadModal: 'true' } });
    }
  }

  isSelectRoute(): boolean {
    return this.router.url.startsWith('/select') ||
      this.router.url.startsWith('/board-settings');
  }
}
