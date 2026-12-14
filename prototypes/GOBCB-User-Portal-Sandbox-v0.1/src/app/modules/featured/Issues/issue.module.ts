import { NgModule } from '@angular/core';
import { SharedModule } from '@modules/shared/shared.module';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { ReportIssueComponent } from '../Issues/pages/report-issue/report-issue.component';
import { ReportIssueListComponent } from '../Issues/pages/report-issue-list/report-issue-list.component';
import { ReportIssueDetailsComponent } from '../Issues/pages/report-issue-details/report-issue-details.component';
import { IssueRoutingModule } from './issue-routing.module';

@NgModule({
  declarations: [
    ReportIssueComponent,
    ReportIssueListComponent,
    ReportIssueDetailsComponent,
  ],
  imports: [SharedModule, IssueRoutingModule],
  exports: [],
  providers: [provideHttpClient(withFetch())],
})
export class IssueModule {}
