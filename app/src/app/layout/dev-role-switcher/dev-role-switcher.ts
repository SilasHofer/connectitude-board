import { CommonModule } from '@angular/common';
import { Component, inject, isDevMode } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AutoCompleteCompleteEvent, AutoCompleteModule } from 'primeng/autocomplete';
import { PermissionService } from '../../services/permission.service';
import { AppRole, ROLE_OPTIONS } from '../../services/permissions';

@Component({
  selector: 'app-dev-role-switcher',
  standalone: true,
  imports: [CommonModule, FormsModule, AutoCompleteModule],
  templateUrl: './dev-role-switcher.html',
  styleUrl: './dev-role-switcher.scss',
})
export class DevRoleSwitcherComponent {
  protected readonly permissions = inject(PermissionService);
  // protected readonly isVisible = isDevMode();
  protected readonly isVisible = true; // Always show for easier testing, can be toggled later with line above
  protected readonly roleOptions = ROLE_OPTIONS;
  protected filteredRoleOptions = [...ROLE_OPTIONS];
  protected selectedRoleOption =
    ROLE_OPTIONS.find((role) => role.value === this.permissions.role()) ?? ROLE_OPTIONS[0];

  searchRoles(event: AutoCompleteCompleteEvent) {
    const query = event.query.trim().toLowerCase();

    this.filteredRoleOptions = query
      ? this.roleOptions.filter(
          (role) =>
            role.label.toLowerCase().includes(query) ||
            role.value.toLowerCase().includes(query),
        )
      : [...this.roleOptions];
  }

  onRoleChange(roleOption: { label: string; value: AppRole } | null) {
    if (!roleOption) {
      return;
    }

    this.permissions.setRole(roleOption.value);
    window.location.reload();
  }
}