import { Routes } from '@angular/router';
import { LayoutComponent } from './layout/layout';
import {AddWidgetComponent} from './add_widget/add_widget';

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
        loadComponent: () => import('./dashboard/dashboard').then(m => m.Dashboard)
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
        path: 'add_widget',
        loadComponent: () => import('./add_widget/add_widget').then(m => m.AddWidgetComponent)
      },
    ]
  }
];
