import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LayoutRegistryService} from '../../services/layout-registry.service';
import { LayoutActionsService } from '../../services/layout-actions.service';
import { PermissionService } from '../../services/permission.service';
import { APP_PERMISSIONS } from '../../services/permissions';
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
  permissions = inject(PermissionService);
  protected readonly appPermissions = APP_PERMISSIONS;
  lockRoute = "icons/play.png";
  Locktext = "Production Mode";

  stateOptions = [
    { label: 'Edit', value: 'edit', icon: '/icons/edit.png', constant: false },
    { label: 'Production', value: 'production', icon: '/icons/play.png', constant: false },
  ];

  value = 'edit';

  constructor(public actions: LayoutActionsService) {
    if (!this.permissions.hasPermission(this.appPermissions.layoutEdit)) {
      this.stateOptions = this.stateOptions.filter(opt => opt.value === 'production');
      this.value = 'production';
    }

    this.updateDisabled();
  }

  onLockClick(newValue: string) {
    if (!this.permissions.hasPermission(this.appPermissions.layoutEdit)) {
      this.value = 'production';
      return;
    }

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
}
