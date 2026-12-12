import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AuthGuard } from '../../core/guard/auth.guard';
import {ProgramHomeComponent} from './pages/program-home/program-home.component';
import {ProgramListComponent} from './pages/program-list/program-list.component';
import {CreateTeamsComponent} from './components/create-teams/create-teams.component';
import {ProgramSettingsComponent} from './components/program-settings/program-settings.component';
import {CreateProgramComponent} from './pages/create-program/create-program.component';
import {TicketConfigurationComponent} from './components/ticket-configuration/ticket-configuration.component';
import {TicketLayoutCreateComponent} from './components/ticket-layout-create/ticket-layout-create.component';
import {TicketLayoutDetailsComponent} from './components/ticket-layout-details/ticket-layout-details.component';
import {ProgramVenueDetailsComponent} from './components/program-venue-details/program-venue-details.component';

const routes: Routes = [
  { path: '', component: ProgramListComponent, canActivate: [AuthGuard] },
  { path: 'program-create', component: CreateProgramComponent, canActivate: [AuthGuard] },
  { path: 'program-create/:programId', component: CreateProgramComponent, canActivate: [AuthGuard] },
  { path: 'program-home/:id', component: ProgramHomeComponent, canActivate: [AuthGuard] },
  { path: 'create/:programId', component: CreateTeamsComponent, canActivate: [AuthGuard] },
  { path: 'edit/:id', component: CreateTeamsComponent, canActivate: [AuthGuard], },
  { path: 'configuration', component: TicketConfigurationComponent, canActivate: [AuthGuard]},
  { path: 'layoutCreate', component: TicketLayoutCreateComponent, canActivate: [AuthGuard]},
  { path: 'layoutDetails/:id', component: TicketLayoutDetailsComponent, canActivate: [AuthGuard]},
  { path: 'programVenueDetails', component: ProgramVenueDetailsComponent, canActivate: [AuthGuard]}
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ProgramManagementRoutingModule { }
