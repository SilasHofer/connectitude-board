import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { LayoutRegistryService } from '../../services/layout-registry.service';
import { LayoutActionsService } from '../../services/layout-actions.service';
import { FormsModule } from '@angular/forms';
import { SelectButtonModule } from 'primeng/selectbutton';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, CommonModule, SelectButtonModule, FormsModule],
  templateUrl: './navbar.html',
  styleUrls: ['./navbar.scss'],
})
export class Navbar {
  registry = inject(LayoutRegistryService);
  router = inject(Router);
  lockRoute = "icons/play.png";
  Locktext = "Production Mode";

  stateOptions = [
    { label: 'Edit', value: 'edit', icon: '/icons/edit.png', constant: false },
    { label: 'Production', value: 'production', icon: '/icons/play.png', constant: false },
  ];

  value = 'edit';

  constructor(public actions: LayoutActionsService) {
    this.updateDisabled();
  }

  onLockClick(newValue: string) {
    if (!newValue) return;
    this.value = newValue;
    this.actions.triggerLock();
    this.updateDisabled();
  }

  private updateDisabled() {
    this.stateOptions = this.stateOptions.map(opt => ({
      ...opt,
      constant: opt.value === this.value
    }));
  }

  removeLayout(layoutId: string, event: MouseEvent) {
    event.stopPropagation();
    this.registry.removeLayout(layoutId);
  }

  addWidgetFromNav() {
    this.router.navigate(['/add-widget']);
  }

}
