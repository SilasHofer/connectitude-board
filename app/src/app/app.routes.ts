import { Routes } from '@angular/router';
import { LayoutComponent } from './layout/layout';

export const routes: Routes = [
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
    children: [
      {
        path: '',
        redirectTo: 'home',
        pathMatch: 'full'
      },
      {
        path: 'dashboard',
        loadComponent: () => import('./dashboard-gridstack/dashboard-gridstack').then(m => m.DashboardComponent)
      },
      {
        path: 'dashboard/:layoutId',
        loadComponent: () => import('./dashboard-gridstack/dashboard-gridstack').then(m => m.DashboardComponent)
      },
      {
        path: 'calendar',
        loadComponent: () => import('./components/calendar/calendar').then(m => m.CalendarComponent)
      },
      {
        path: 'green-cross',
        loadComponent: () => import('./components/greencross/greencross').then(m => m.GreenCrossComponent)
      },
      {
        path: 'add-widget',
        loadComponent: () => import('./add-widget/add-widget').then(m => m.AddWidgetComponent)
      },
      {
        path: 'widget/:name',
        loadComponent: () => import('./widget-details/widget-details').then(m => m.WidgetDetails)
      },
      {
        path: 'widget/:name/settings',
        loadComponent: () => import('./widget-settings/widget-settings').then(m => m.WidgetSettings)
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
        loadComponent: () => import('./add-navigation-point/add-navigation-point').then(m => m.AddNavigationPoint)
      },
      {
        path: 'board-settings/:type/:id',
        loadComponent: () => import('./board-settings/board-settings').then(m => m.BoardSettings)
      },
    ]
  }
];
