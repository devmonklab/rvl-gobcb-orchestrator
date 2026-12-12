import { RouterModule } from '@angular/router';
import { NgModule } from '@angular/core';
import { NotfoundComponent } from './core/notfound/notfound.component';
import { AppLayoutComponent } from "./layout/app.layout.component";
import { ChangePasswordComponent } from './modules/auth/change-password/change-password.component';
import { LimitedMenuGuard } from './core/guard/limited-menu.guard';
import { ProgramMenuGuard } from './core/guard/program-menu.guard';
import { AuthGuard } from './core/guard/auth.guard';

@NgModule({
    imports: [
        RouterModule.forRoot([
            {
                path: '', component: AppLayoutComponent, canActivate: [AuthGuard],
                children: [
                    { path: '', loadChildren: () => import('./features/dashboard/dashboard.module').then(m => m.DashboardModule), canActivate: [ProgramMenuGuard] },
                    { path: 'events', loadChildren: () => import('./features/events/events.module').then(m => m.EventsModule), canActivate: [ProgramMenuGuard] },
                    { path: 'activity-log', loadChildren: () => import('./features/global-activity-log/global-activity-log.module').then(m => m.ProgramActivityLogModule), canActivate: [AuthGuard] },
                    { path: 'users', loadChildren: () => import('./features/users/user.module').then(m => m.UserModule), canActivate: [LimitedMenuGuard] },
                    { path: 'promo-management', loadChildren: () => import('./features/promo-management/promo-management.module').then(m=>m.PromoManagementModule), canActivate: [ProgramMenuGuard] },
                    { path: 'ticket-layout', loadChildren:() => import('./features/ticket-layout-management/ticket-layout-management.module').then(m => m.TicketLayoutManagementModule), canActivate: [ProgramMenuGuard] },
                    { path: 'ticket-checker', loadChildren: () => import('./features/ticket-checker/ticket-checker.module').then(m => m.TicketCheckerModule), canActivate: [LimitedMenuGuard] },
                    { path: 'settings', loadChildren: () => import('./features/program-settings/program-settings.module').then(m => m.ProgramSettingsModule), canActivate: [LimitedMenuGuard] },
                    { path: 'issues', loadChildren: () => import('./features/issues/issues.module').then(m => m.IssuesModule), canActivate: [ProgramMenuGuard] },
                    { path: 'report', loadChildren: () => import('./features/reports/reports.module').then(m => m.ReportsModule), canActivate: [ProgramMenuGuard] },
                    { path: 'change-password', component: ChangePasswordComponent },
                    { path: 'media-configuration', loadChildren: () => import('./features/media-configuration/media-configuration.module').then(m => m.MediaConfigurationModule) },
                    { path: 'home', loadChildren: () => import('./features/home/home.module').then(m => m.HomeModule), canActivate: [AuthGuard] },
                    { path: 'agent-user', loadChildren: () => import('./features/agent-user/agent-user.module').then(m => m.AgentUserModule), canActivate: [LimitedMenuGuard] },
                    { path: 'venue-management', loadChildren: () => import('./features/venue-management/venue-management.module').then(m => m.VenueManagementModule), canActivate: [LimitedMenuGuard] },
                    { path: 'program-management', loadChildren:() => import('./features/program-management/program-management.module').then(m => m.ProgramManagementModule), canActivate: [LimitedMenuGuard] },
                    { path: 'content-editor', loadChildren: () => import('./features/content-editor/content-editor.module').then(m => m.ContentEditorModule) }
                ]
            },
            { path: 'auth', loadChildren: () => import('./modules/auth/auth.module').then(m => m.AuthModule) },
            { path: 'notfound', component: NotfoundComponent },
            { path: '**', redirectTo: '/notfound' },
        ], { scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled', onSameUrlNavigation: 'reload' })
    ],
    exports: [RouterModule]
})
export class AppRoutingModule {
}
