import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { DefaultLayoutComponent } from './modules/layout/components/default/default.component';
import { AuthGuard } from '@modules/core/guards/authentication.guard';
import { UnAuthGuard } from '@modules/core/guards/unAuthentication.guard';
import { LanguageGuard } from '@modules/core/guards/language.guard';

const appRoutes: Routes = [
  {
    path: '',
    loadChildren: () =>
      import('@modules/featured/events/event.module').then(
        (m) => m.EventModule
      ),
  },
  {
    path: 'tickets',
    canActivate: [AuthGuard],
    loadChildren: () =>
      import('@modules/featured/tickets/ticket.module').then(
        (m) => m.TicketModule
      ),
  },
  {
    path: 'issues',
    canActivate: [AuthGuard],
    loadChildren: () =>
      import('@modules/featured/Issues/issue.module').then(
        (m) => m.IssueModule
      ),
  },
  {
    path: 'auth',
    canActivate: [UnAuthGuard],
    loadChildren: () =>
      import('@modules/featured/auth/auth.module').then(
        (m) => m.AuthModule
      ),
  },
  {
    path: 'user-profile',
    loadChildren: () =>
      import('@modules/featured/profile/profile.module').then(
        (m) => m.ProfileModule
      ),
  },
];

const routes: Routes = [
  // Redirect root to default language
  {
    path: '',
    redirectTo: '/en',
    pathMatch: 'full'
  },
  // Handle payment redirect without language
  {
    path: 'tickets',
    redirectTo: (route) => {
      const savedLanguage = localStorage.getItem('selectedLanguage') || 'en';
      return `/${savedLanguage}/tickets`;
    },
    pathMatch: 'prefix'
  },
  // Language-specific routes
  {
    path: ':lang',
    component: DefaultLayoutComponent,
    canActivate: [LanguageGuard],
    children: appRoutes
  },
  // Wildcard route: Redirect to default language homepage
  {
    path: '**',
    redirectTo: '/en',
  },
];

@NgModule({
  imports: [
    RouterModule.forRoot(routes, {
      scrollPositionRestoration: 'top',
      initialNavigation: 'enabledBlocking',
    }),
  ],
  exports: [RouterModule],
})
export class AppRoutingModule {}

//test pipeline