import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { DevRoleSwitcherComponent } from '../layout/dev-role-switcher/dev-role-switcher';
import { PermissionService } from '../services/permission.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ButtonModule, MessageModule, DevRoleSwitcherComponent],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class FakeLoginComponent {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly permissionService = inject(PermissionService);
  protected readonly missingPermissions =
    this.route.snapshot.queryParamMap
      .get('missingPermissions')
      ?.split(',')
      .map(permission => permission.trim())
      .filter(Boolean) ?? [];

  protected get permissionErrorText(): string {
    const missingLabel = this.missingPermissions.length > 1 ? 'permissions' : 'permission';
    return `Your current role does not have permission to perform this action. Missing ${ missingLabel }: ${ this.missingPermissions.join(', ') }`;
  }

  enterBoard() {
    const redirectTo = this.route.snapshot.queryParamMap.get('redirectTo');
    const target = redirectTo?.startsWith('/') ? redirectTo : '/dashboard';

    this.router.navigateByUrl(target);
  }
}
