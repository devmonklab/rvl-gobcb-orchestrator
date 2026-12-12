import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { AuthGuard } from '../../core/guard/auth.guard';
import { AgentUserListComponent } from './pages/agent-user-list/agent-user-list.component';

@NgModule({
  declarations: [],
  imports: [
    RouterModule.forChild([
      { path: '', component: AgentUserListComponent, canActivate: [AuthGuard] }
    ])
  ]
})
export class AgentUserRoutingModule { }
