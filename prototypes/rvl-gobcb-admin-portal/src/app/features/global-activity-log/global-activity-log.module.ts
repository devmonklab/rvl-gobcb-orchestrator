import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ProgramActivityLogRoutingModule } from './global-activity-log-routing.module';
import { ActivityLogComponent } from './pages/activity-log/activity-log.component';
import { UIComponentModule } from '../../shared/uicomponent/uicomponent.module';

@NgModule({
  declarations: [
    ActivityLogComponent
  ],
  imports: [
    CommonModule,
    UIComponentModule,
    ProgramActivityLogRoutingModule
  ]
})
export class ProgramActivityLogModule { }
