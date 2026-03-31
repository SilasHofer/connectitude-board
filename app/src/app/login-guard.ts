import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { PermissionService } from './services/permission.service';

export const loginGuard: CanActivateFn = (_route, state) => {
  const permissions = inject(PermissionService);
  const router = inject(Router);

  if (permissions.isLoggedIn()) {
    return true;
  }

  return router.createUrlTree(['/login'], {
    queryParams: { redirectTo: state.url },
  });
};
