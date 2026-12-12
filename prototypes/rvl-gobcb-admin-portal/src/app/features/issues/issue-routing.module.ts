import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { AuthGuard } from '../../core/guard/auth.guard';
import { IssueListComponent } from './pages/issue-list/issue-list.component';
import { IssueDetailsComponent } from './pages/issue-details/issue-details.component';
import { ReconciliationComponent } from './pages/reconciliation/reconciliation.component';

@NgModule({
  imports: [RouterModule.forChild([
    { path: 'list', component: IssueListComponent, canActivate: [AuthGuard] },
    { path: ':id/details', component: IssueDetailsComponent, canActivate: [AuthGuard] },
    { path: 'reconciliation', component: ReconciliationComponent, canActivate: [AuthGuard] }
  ])],
  exports: [RouterModule]
})
export class IssueRoutingModule { }
