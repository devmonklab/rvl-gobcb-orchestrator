import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { UserListComponent } from './pages/user-list/user-list.component';
import { AuthGuard } from '../../core/guard/auth.guard';



@NgModule({
  imports: [RouterModule.forChild([
    { path: '', component: UserListComponent, canActivate: [AuthGuard] }
  ])],
  exports: [RouterModule]
})

export class UserRoutingModule { }
