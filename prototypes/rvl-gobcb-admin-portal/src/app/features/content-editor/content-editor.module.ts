import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ContentEditorComponent } from './components/content-editor/content-editor.component';
import { ContentEditorRoutingModule } from './content-editor-routing.module';
import { UIComponentModule } from '../../shared/uicomponent/uicomponent.module';
import { TableModule } from 'primeng/table';
import { TabMenuModule } from 'primeng/tabmenu';
import { TicketPricingListComponent } from './components/ticket-pricing/ticket-pricing-list/ticket-pricing-list.component';
import { CreateTicketPricingComponent } from './components/ticket-pricing/create-ticket-pricing/create-ticket-pricing.component';
import { TermsConditionsComponent } from './components/terms-conditions/terms-conditions.component';
import { FaqComponent } from './components/faq/faq.component';
import { PrivacyPolicyComponent } from './components/privacy-policy/privacy-policy.component';
import { StyleClassModule } from "primeng/styleclass";
import { NoticeListComponent } from './components/notice/notice-list/notice-list.component';
import { CreateNoticeComponent } from './components/notice/create-notice/create-notice.component';



@NgModule({
  declarations: [
    ContentEditorComponent,
    TicketPricingListComponent,
    CreateTicketPricingComponent,
    TermsConditionsComponent,
    FaqComponent,
    PrivacyPolicyComponent,
    NoticeListComponent,
    CreateNoticeComponent
  ],
  imports: [
    CommonModule,
    UIComponentModule,
    TableModule,
    TabMenuModule,
    ContentEditorRoutingModule,
    StyleClassModule
]
})
export class ContentEditorModule { }
