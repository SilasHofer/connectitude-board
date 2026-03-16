import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Navbar } from './navbar/navbar';
import { Sidebar } from './sidebar/sidebar';
import { DevRoleSwitcherComponent } from './dev-role-switcher/dev-role-switcher';
import { LayoutActionsService } from '../services/layout-actions.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterOutlet, CommonModule, Navbar, Sidebar, DevRoleSwitcherComponent],
  templateUrl: './layout.html',
  styleUrl: './layout.scss',
})
export class LayoutComponent {



  constructor(public actions: LayoutActionsService) {}
  
  onLockClick() {
      this.actions.triggerLock();
  }

  handleSaveLayout() {
    this.actions.triggerSave();
  }

  handleLoadLayout() {
    this.actions.triggerLoad();
  }

}