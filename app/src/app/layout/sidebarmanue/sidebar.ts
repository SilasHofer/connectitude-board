import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DockModule } from 'primeng/dock';
import { RadioButtonModule } from 'primeng/radiobutton';
import { TooltipModule } from 'primeng/tooltip';
import { MenuItem } from 'primeng/api';

@Component({
    selector: 'app-sidebar',
    templateUrl: './sidebar.html',
    styleUrl: './sidebar.scss',
    standalone: true,
    imports: [DockModule, RadioButtonModule, TooltipModule, FormsModule, RouterLink, CommonModule]
})
export class Sidebar implements OnInit {

  items: MenuItem[] = [];

  isCollapsed = false;

  ngOnInit() {
    this.items = [
     
    {
      label: 'Edit',
      icon: '/icons/edit.png',
      routerLink: '/edit'
    },
    {
      label: 'Layout',
      icon: '/icons/layout.png',
      routerLink: '/layout'
    },
    {
      label: 'Grid',
      icon: '/icons/grid.png',
      routerLink: '/grid'
    },
    
    ];
  }

  toggleSidebar() {
    this.isCollapsed = !this.isCollapsed;
  }
}
