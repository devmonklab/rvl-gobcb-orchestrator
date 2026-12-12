import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TicketLayoutManagementRoutingModule } from './ticket-layout-management-routing.module';
import { TicketLayoutListComponent } from './pages/ticket-layout-list/ticket-layout-list.component';
import { UIComponentModule } from '../../shared/uicomponent/uicomponent.module';
import { TicketLayoutCreateComponent } from './pages/ticket-layout-create/ticket-layout-create.component';
import { TicketLayoutDetailsComponent } from './pages/ticket-layout-details/ticket-layout-details.component';
import { PdfViewerModule } from 'ng2-pdf-viewer';
import { ProgramWiseTicketLayoutComponent } from './pages/program-wise-ticket-layout/program-wise-ticket-layout.component';



@NgModule({
  declarations: [
    ProgramWiseTicketLayoutComponent,
    TicketLayoutListComponent,
    TicketLayoutCreateComponent,
    TicketLayoutDetailsComponent
  ],
  imports: [
    CommonModule,
    TicketLayoutManagementRoutingModule,
    UIComponentModule,
    PdfViewerModule
  ]
})
export class TicketLayoutManagementModule { }
