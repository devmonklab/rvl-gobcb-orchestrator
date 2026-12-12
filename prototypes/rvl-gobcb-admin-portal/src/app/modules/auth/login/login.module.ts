import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LoginRoutingModule } from './login-routing.module';
import { LoginComponent } from './login.component';
import { UIComponentModule } from '../../../shared/uicomponent/uicomponent.module';
// SANDBOX-ONLY: demo-account quick-fill on the login page
import { SandboxDemoAccountsComponent } from '../../../sandbox/ui/demo-accounts.component';

@NgModule({
    imports: [
        CommonModule,
        LoginRoutingModule,
        UIComponentModule,
        SandboxDemoAccountsComponent // SANDBOX-ONLY
    ],
    declarations: [LoginComponent],
    exports: [LoginComponent],
})
export class LoginModule { }