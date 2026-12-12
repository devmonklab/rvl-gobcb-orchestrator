import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { ActivityLogComponent } from './pages/activity-log/activity-log.component';
import { AuthGuard } from '../../core/guard/auth.guard';

@NgModule({
    imports: [RouterModule.forChild([
        { path: '', component: ActivityLogComponent, canActivate: [AuthGuard] }
    ])],
    exports: [RouterModule]
})

export class ProgramActivityLogRoutingModule { }
