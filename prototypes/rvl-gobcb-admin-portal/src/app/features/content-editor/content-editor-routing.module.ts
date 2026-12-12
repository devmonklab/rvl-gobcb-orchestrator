import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ContentEditorComponent } from './components/content-editor/content-editor.component';
import { AuthGuard } from '../../core/guard/auth.guard';
import { TicketPricingListComponent } from './components/ticket-pricing/ticket-pricing-list/ticket-pricing-list.component';
import { CreateTicketPricingComponent } from './components/ticket-pricing/create-ticket-pricing/create-ticket-pricing.component';
import { UnsavedChangesGuard } from '../../shared/unsave-changes-guard/unsaved-changes.guard';
import { CreateNoticeComponent } from './components/notice/create-notice/create-notice.component';
import { NoticeListComponent } from './components/notice/notice-list/notice-list.component';
import { TermsConditionsComponent } from './components/terms-conditions/terms-conditions.component';
import { FaqComponent } from './components/faq/faq.component';
import { PrivacyPolicyComponent } from './components/privacy-policy/privacy-policy.component';



@NgModule({
  declarations: [],
  imports: [
    CommonModule,
    [RouterModule.forChild([
      {
        path: '', component: ContentEditorComponent, canActivate: [AuthGuard],
        children: [
          { path: '', redirectTo: 'terms-conditions', pathMatch: 'full' },
          { path: 'terms-conditions', component: TermsConditionsComponent },
          { path: 'faq', component: FaqComponent },
          { path: 'privacy-policy', component: PrivacyPolicyComponent },
          { path: 'ticket-pricing', component: TicketPricingListComponent },
          { path: 'ticket-pricing/create', component: CreateTicketPricingComponent },
          { path: 'ticket-pricing/edit', component: CreateTicketPricingComponent, canDeactivate: [UnsavedChangesGuard] },
          { path: 'notice', component: NoticeListComponent },
          { path: 'notice/create', component: CreateNoticeComponent },
          { path: 'notice/edit', component: CreateNoticeComponent, canDeactivate: [UnsavedChangesGuard] }
        ]
      }
    ])]
  ],
  exports: [RouterModule]
})
export class ContentEditorRoutingModule { }
