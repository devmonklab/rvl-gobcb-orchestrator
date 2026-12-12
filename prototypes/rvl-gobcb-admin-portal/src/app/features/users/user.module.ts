import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UserListComponent } from './pages/user-list/user-list.component';
import { UserRoutingModule } from './user-routing.module';
import { UIComponentModule } from '../../shared/uicomponent/uicomponent.module';



@NgModule({
  declarations: [UserListComponent],
  imports: [
    CommonModule,
    UIComponentModule,
    UserRoutingModule
  ]
})

export class UserModule { }
