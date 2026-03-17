import { Routes } from '@angular/router';
import { LayoutComponent } from './layout/layout';

export const routes: Routes = [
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
        path: 'home',
        loadComponent: () => import('./home/home').then(m => m.Home)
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
        path: 'test',
        loadComponent: () => import('./test/test').then(m => m.TestComponent)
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
      }
    ]
  }
];
