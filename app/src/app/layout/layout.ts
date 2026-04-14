import {Component} from '@angular/core';
import {Router, RouterOutlet} from '@angular/router';
import {CommonModule} from '@angular/common';
import {Navbar} from './navbar/navbar';
import {Sidebar} from './sidebar/sidebar';
import {LayoutActionsService} from '../services/layout-actions.service';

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
  ) {
  }

  isDashboardRoute(): boolean {
    return this.router.url.startsWith('/dashboard');
  }

  handleSaveLayout() {
    this.actions.triggerSave();
  }

  handleLoadLayout() {
    this.actions.triggerLoad();
  }

  isSelectRoute(): boolean {
    return this.router.url.startsWith('/select') ||
      this.router.url.startsWith('/board-settings');
  }
}
