import { inject } from '@angular/core';
import { CanActivateFn, CanMatchFn, Data, Route, Router, UrlSegment } from '@angular/router';
import { PermissionService } from './services/permission.service';
import { AppPermission } from './services/permissions';

function hasRoutePermission(data: Data | undefined, redirectTo: string) {
  const permissionService = inject(PermissionService);
  const router = inject(Router);

  const requiredPermissions = (data?.['requiredPermissions'] as AppPermission[] | undefined) ?? [];
  const requireAll = (data?.['requireAllPermissions'] as boolean | undefined) ?? true;

  if (requiredPermissions.length === 0) {
    return true;
  }

  const hasAccess = requireAll
    ? permissionService.hasAllPermissions(requiredPermissions)
    : permissionService.hasAnyPermission(requiredPermissions);

  if (hasAccess) {
    return true;
  }

  const userPermissions = permissionService.permissions();
  const missingPermissions = requiredPermissions.filter(
    permission => !userPermissions.includes(permission),
  );

  return router.createUrlTree(['/login'], {
    queryParams: {
      redirectTo,
      missingPermissions: missingPermissions.join(','),
    },
  });
};

export const permissionGuard: CanActivateFn = (route, state) => {
  return hasRoutePermission(route.data, state.url);
};

export const permissionMatchGuard: CanMatchFn = (route: Route, segments: UrlSegment[]) => {
  const redirectTo = '/' + segments.map(segment => segment.path).join('/');
  return hasRoutePermission(route.data, redirectTo);
};
