import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthRoutingModule } from './auth-routing.module';
import { ChangePasswordComponent } from './change-password/change-password.component';
import { ReactiveFormsModule } from '@angular/forms';
import { UIComponentModule } from '../../shared/uicomponent/uicomponent.module';
import { ForgotPasswordComponent } from './forgot-password/forgot-password.component';

@NgModule({
    declarations:[
        ChangePasswordComponent, 
        ForgotPasswordComponent
    ],
    imports: [
        CommonModule,
        AuthRoutingModule,
        ReactiveFormsModule,
        UIComponentModule
    ],
    exports:[ChangePasswordComponent]
})
export class AuthModule { }
