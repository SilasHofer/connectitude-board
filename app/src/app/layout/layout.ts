import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Navbar } from './navbar/navbar';
import { Sidebar } from './sidebarmanue/sidebar';
import { LayoutActionsService } from '../services/layout-actions.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterOutlet, CommonModule, Navbar, Sidebar],
  templateUrl: './layout.html',
  styleUrl: './layout.scss',
})
export class LayoutComponent {

  constructor(private actions: LayoutActionsService) {}

  handleSaveLayout() {
    this.actions.triggerSave();
  }

  handleLoadLayout() {
    this.actions.triggerLoad();
  }
}