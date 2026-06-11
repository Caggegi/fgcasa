import { Routes } from '@angular/router';
import { authGuard, houseGuard, noHouseGuard } from './core/guards';

export const routes: Routes = [
  { path: 'auth', loadComponent: () => import('./pages/auth/auth.page').then(m => m.AuthPage) },
  {
    path: 'setup', canActivate: [noHouseGuard],
    loadComponent: () => import('./pages/house-setup/house-setup.page').then(m => m.HouseSetupPage),
  },
  {
    path: 'app', canActivate: [authGuard, houseGuard],
    loadComponent: () => import('./pages/shell/shell.component').then(m => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'home' },
      { path: 'home', loadComponent: () => import('./pages/dashboard/dashboard.page').then(m => m.DashboardPage) },
      { path: 'chores', loadComponent: () => import('./pages/chores/chores.page').then(m => m.ChoresPage) },
      { path: 'calendar', loadComponent: () => import('./pages/calendar/calendar.page').then(m => m.CalendarPage) },
      { path: 'chat', loadComponent: () => import('./pages/chat/chat.page').then(m => m.ChatPage) },
      { path: 'expenses', loadComponent: () => import('./pages/expenses/expenses.page').then(m => m.ExpensesPage) },
      { path: 'notifications', loadComponent: () => import('./pages/notifications/notifications.page').then(m => m.NotificationsPage) },
      { path: 'reminders', loadComponent: () => import('./pages/reminders/reminders.page').then(m => m.RemindersPage) },
    ],
  },
  { path: '', pathMatch: 'full', redirectTo: 'app' },
  { path: '**', redirectTo: 'app' },
];
