import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Navbar } from './navbar/navbar';
import { Sidebar } from './sidebar/sidebar';
import { LayoutActionsService } from '../services/layout-actions.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterOutlet, CommonModule, Navbar, Sidebar],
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