import { computed, Injectable, signal } from '@angular/core';
import { APP_PERMISSIONS, AppPermission, AppRole, DEFAULT_ROLE, getPermissionsForRole, isAppRole } from './permissions';

export interface MockUser {
  id: string;
  name: string;
  role: AppRole;
  permissions: AppPermission[];
}

@Injectable({ providedIn: 'root' })
export class PermissionService {
  private readonly STORAGE_KEY = 'mock-user-role';
  private readonly roleState = signal<AppRole>(this.readRole());

  readonly role = computed(() => this.roleState());
  readonly permissions = computed(() => getPermissionsForRole(this.roleState()));

  readonly user = computed<MockUser>(() => ({
    id: 'mock-user',
    name: 'Mock User',
    role: this.roleState(),
    permissions: this.permissions(),
  }));

  readonly canEditLayouts = computed(() => this.hasPermission(APP_PERMISSIONS.layoutEdit));
  readonly canDeleteLayouts = computed(() => this.hasPermission(APP_PERMISSIONS.layoutDelete));
  readonly canManageLayouts = computed(() => this.hasPermission(APP_PERMISSIONS.layoutManage));
  readonly canManageUsers = computed(() => this.hasPermission(APP_PERMISSIONS.userManage));
  readonly startsInProductionMode = computed(() => !this.hasPermission(APP_PERMISSIONS.layoutEdit));

  hasPermission(permission: AppPermission): boolean {
    return this.permissions().includes(permission);
  }

  hasAnyPermission(permissions: readonly AppPermission[]): boolean {
    return permissions.some(permission => this.hasPermission(permission));
  }

  hasAllPermissions(permissions: readonly AppPermission[]): boolean {
    return permissions.every(permission => this.hasPermission(permission));
  }

  setRole(role: AppRole) {
    this.roleState.set(role);
    localStorage.setItem(this.STORAGE_KEY, role);
  }

  isLoggedIn(): boolean {
    return isAppRole(localStorage.getItem(this.STORAGE_KEY));
  }

  private readRole(): AppRole {
    const savedRole = localStorage.getItem(this.STORAGE_KEY);

    if (isAppRole(savedRole)) {
      return savedRole;
    }

    return DEFAULT_ROLE;
  }
}
