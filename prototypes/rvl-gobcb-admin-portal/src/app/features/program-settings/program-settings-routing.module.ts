import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ProgramSettingsUpdateComponent } from './pages/program-settings-update/program-settings-update.component';
import { RouterModule } from '@angular/router';
import { AuthGuard } from '../../core/guard/auth.guard';
import { LandingPageListComponent } from './pages/landing-page-list/landing-page-list.component';
import { LandingPageCreateComponent } from './pages/landing-page-create/landing-page-create.component';
import { NoticeComponent } from './pages/notice/notice.component';
import { ProgramComponent } from './pages/program/program.component';
import { ProgramTeamsComponent } from './pages/program-teams/program-teams.component';
import { ProgramVenuesComponent } from './pages/program-venues/program-venues.component';
import { ProgramVenueMappingComponent } from './pages/program-venue-mapping/program-venue-mapping.component';
import { FooterSettingsComponent } from './pages/footer-settings/footer-settings.component';



@NgModule({
  declarations: [],
  imports: [
    CommonModule,
    RouterModule.forChild([
      { path: '', component: ProgramSettingsUpdateComponent, canActivate: [AuthGuard] },
      {
        path: 'landing-page',
        children: [
          {
            path: '',
            component: LandingPageListComponent,
            canActivate: [AuthGuard],
          },
          {
            path: 'create',
            component: LandingPageCreateComponent,
            canActivate: [AuthGuard],
          },
          {
            path: 'edit/:id',
            component: LandingPageCreateComponent,
            canActivate: [AuthGuard],
          },
        ],
      },
      {
        path:'notice',
        children: [
          { path: '', component: NoticeComponent, canActivate: [AuthGuard] }
        ]
      },
      {
        path:'programs',
        children: [
          { path: '', component: ProgramComponent, canActivate: [AuthGuard] }
        ]
      },
      {
        path:'program-teams',
        children: [
          { path: '', component: ProgramTeamsComponent, canActivate: [AuthGuard] }
        ]
      },
      {
        path:'program-venues',
        children: [
          { path: '', component: ProgramVenuesComponent, canActivate: [AuthGuard] }
        ]
      },
      {
        path:'footer-settings',
        children: [
          { path: '', component: FooterSettingsComponent, canActivate: [AuthGuard] }
        ]
      }
    ])
  ]
})

export class ProgramSettingsRoutingModule { }