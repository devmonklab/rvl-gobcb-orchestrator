import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { ProgramManagementRoutingModule } from './program-management-routing.module';
import {ProgramHomeComponent} from './pages/program-home/program-home.component';
import {ProgramListComponent} from './pages/program-list/program-list.component';
import {UIComponentModule} from '../../shared/uicomponent/uicomponent.module';
import {TeamsListComponent} from './components/teams-list/teams-list.component';
import {CreateTeamsComponent} from './components/create-teams/create-teams.component';
import {ProgramSettingsComponent} from './components/program-settings/program-settings.component';
import {CreateProgramComponent} from './pages/create-program/create-program.component';
import {TicketLayoutListComponent} from './components/ticket-layout-list/ticket-layout-list.component';
import {TicketConfigurationComponent} from './components/ticket-configuration/ticket-configuration.component';
import {TicketLayoutCreateComponent} from './components/ticket-layout-create/ticket-layout-create.component';
import {TicketLayoutDetailsComponent} from './components/ticket-layout-details/ticket-layout-details.component';
import {PdfViewerModule} from 'ng2-pdf-viewer';
import {ProgramVenueListComponent} from './components/program-venue-list/program-venue-list.component';
import {ProgramVenueDetailsComponent} from './components/program-venue-details/program-venue-details.component';
import {EditProgramComponent} from './pages/edit-program/edit-program.component';


@NgModule({
  declarations: [
    ProgramHomeComponent,
    ProgramListComponent,
    CreateProgramComponent,
    EditProgramComponent,
    TeamsListComponent,
    CreateTeamsComponent,
    ProgramSettingsComponent,
    TicketLayoutListComponent,
    TicketConfigurationComponent,
    TicketLayoutCreateComponent,
    TicketLayoutDetailsComponent,
    ProgramVenueListComponent,
    ProgramVenueDetailsComponent
  ],
  imports: [
    CommonModule,
    ProgramManagementRoutingModule,
    UIComponentModule,
    PdfViewerModule
  ]
})
export class ProgramManagementModule { }
