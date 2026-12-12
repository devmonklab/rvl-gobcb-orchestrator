import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UIComponentModule } from '../../shared/uicomponent/uicomponent.module';
import { ProgramSettingsUpdateComponent } from './pages/program-settings-update/program-settings-update.component';
import { ProgramSettingsRoutingModule } from './program-settings-routing.module';
import { LandingPageListComponent } from './pages/landing-page-list/landing-page-list.component';
import { LandingPageCreateComponent } from './pages/landing-page-create/landing-page-create.component';
import { NoticeComponent } from './pages/notice/notice.component';
import { ProgramComponent } from './pages/program/program.component';
import { ProgramTeamsComponent } from './pages/program-teams/program-teams.component';
import { ProgramVenuesComponent } from './pages/program-venues/program-venues.component';
import { ProgramVenueMappingComponent } from './pages/program-venue-mapping/program-venue-mapping.component';
import { FooterSettingsComponent } from './pages/footer-settings/footer-settings.component';



@NgModule({
  declarations: [
    ProgramSettingsUpdateComponent,
    LandingPageListComponent,
    LandingPageCreateComponent,
    NoticeComponent,
    ProgramComponent,
    ProgramTeamsComponent,
    ProgramVenuesComponent,
    ProgramVenueMappingComponent,
    FooterSettingsComponent
  ],
  imports: [
    CommonModule,
    UIComponentModule,
    ProgramSettingsRoutingModule
  ]
})
export class ProgramSettingsModule { }
