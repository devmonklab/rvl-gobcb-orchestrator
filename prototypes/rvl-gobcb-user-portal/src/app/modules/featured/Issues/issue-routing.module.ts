import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ReportIssueComponent } from './pages/report-issue/report-issue.component';
import { ReportIssueListComponent } from './pages/report-issue-list/report-issue-list.component';
import { ReportIssueDetailsComponent } from './pages/report-issue-details/report-issue-details.component';

const routes: Routes = [
  { path: '', component: ReportIssueListComponent },
  { path: 'issue/:id', component: ReportIssueComponent },
  { path: 'issue-details/:id', component: ReportIssueDetailsComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class IssueRoutingModule {}
