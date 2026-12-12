import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UIComponentModule } from '../../shared/uicomponent/uicomponent.module';
import { AgentUserRoutingModule } from './agent-user-routing.module';
import { AgentUserListComponent } from './pages/agent-user-list/agent-user-list.component';



@NgModule({
  declarations: [
    AgentUserListComponent
  ],
  imports: [
    CommonModule,
    UIComponentModule,
    AgentUserRoutingModule
  ]
})
export class AgentUserModule { }
