import { Routes } from '@angular/router';
import { LayoutComponent } from './layout/layout';
import { loginGuard } from './login-guard';
import { permissionGuard, permissionMatchGuard } from './permission-guard';
import { APP_PERMISSIONS } from './services/permissions';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'select',
    pathMatch: 'full'
  },
  {
    path: 'login',
    loadComponent: () => import('./login/login').then(m => m.FakeLoginComponent)
  },
  // Mobile remote controller — standalone page (no navbar/sidebar)
  {
    path: 'remote/:sessionId',
    loadComponent: () =>
      import('./features/remote-control/remote-controller/remote-controller.component')
        .then(m => m.RemoteControllerComponent)
  },
  {
    path: '',
    component: LayoutComponent,
    canActivate: [loginGuard],
    children: [
      // {
      //   path: 'dashboard',
      //   loadComponent: () => import('./dashboard-gridstack/dashboard-gridstack').then(m => m.DashboardComponent),
      //   canMatch: [permissionMatchGuard],
      //   canActivate: [permissionGuard],
      //   data: {
      //     requiredPermissions: [APP_PERMISSIONS.layoutView],
      //   },
      // },
      {
        path: 'dashboard/:layoutId',
        loadComponent: () => import('./dashboard-gridstack/dashboard-gridstack').then(m => m.DashboardComponent),
        canMatch: [permissionMatchGuard],
        canActivate: [permissionGuard],
        data: {
          requiredPermissions: [APP_PERMISSIONS.layoutView],
        },
      },
      {
        path: 'add-widget',
        canMatch: [permissionMatchGuard],
        canActivate: [permissionGuard],
        data: {
          requiredPermissions: [APP_PERMISSIONS.layoutEdit],
        },
        loadComponent: () => import('./add-widget/add-widget').then(m => m.AddWidgetComponent)
      },
      {
        path: 'template/:name/configure',
        loadComponent: () => import('./configure-template/configure-template').then(m => m.ConfigureTemplateComponent),
        canMatch: [permissionMatchGuard],
        canActivate: [permissionGuard],
        data: {
          requiredPermissions: [APP_PERMISSIONS.layoutEdit],
        },
      },
      {
        path: 'widget/:name',
        loadComponent: () => import('./widget-details/widget-details').then(m => m.WidgetDetails),
        canMatch: [permissionMatchGuard],
        canActivate: [permissionGuard],
        data: {
          requiredPermissions: [APP_PERMISSIONS.layoutEdit],
        },
      },
      {
        path: 'widget/:name/settings',
        loadComponent: () => import('./widget-settings/widget-settings').then(m => m.WidgetSettings),
        canMatch: [permissionMatchGuard],
        canActivate: [permissionGuard],
        data: {
          requiredPermissions: [APP_PERMISSIONS.layoutEdit],
        },
      },
      {
        path: 'select',
        loadComponent: () => import('./choose-layout/choose-layout').then(m => m.ChooseLayout)
      },
      {
        path: 'board-settings',
        loadComponent: () => import('./board-settings/board-settings').then(m => m.BoardSettings)
      },
      {
        path: 'add-navigation-point/:type',
        loadComponent: () => import('./add-navigation-point/add-navigation-point').then(m => m.AddNavigationPoint),
        canMatch: [permissionMatchGuard],
        canActivate: [permissionGuard],
        data: {
          requiredPermissions: [APP_PERMISSIONS.layoutEdit],
        },
      },
      {
        path: 'board-settings/:type/:id',
        loadComponent: () => import('./board-settings/board-settings').then(m => m.BoardSettings)
      },
    ]
  }
];
