import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AuthPageComponent } from './pages/auth-page.component';
import { UserRegistrationComponent } from './components/user-registration/user-registration.component';
import { UserLoginComponent } from './components/user-login/user-login.component';
import { EmailVerificationCodeComponent } from './components/email-verification-code/email-verification-code.component';
import { PhoneVerificationCodeComponent } from './components/phone-verification-code/phone-verification-code.component';
import { SetPasswordComponent } from './components/set-password/set-password.component';
import { EmailVerifiedComponent } from './components/email-verified/email-verified.component';
import { PhoneVerifiedComponent } from './components/phone-verified/phone-verified.component';
import { MessageSentComponent } from '../events/pages/message-sent/message-sent.component';
import { PhoneVerificationResetPasswordComponent } from './components/phone-verification-reset-password/phone-verification-reset-password.component';
import { ResetPasswordPhoneCodeComponent } from './components/reset-password-phone-code/reset-password-phone-code.component';
import { ResetPasswordSuccessfulComponent } from './components/reset-password-successful/reset-password-successful.component';

const routes: Routes = [
  {
    path: '',
    component: AuthPageComponent,
    children: [
      { path: 'register', component: UserRegistrationComponent },
      { path: 'login', component: UserLoginComponent },
      { path: 'verify-email', component: EmailVerificationCodeComponent },
      { path: 'verify-phone', component: PhoneVerificationCodeComponent },
      { path: 'set-password', component: SetPasswordComponent },
      { path: 'email-verified', component: EmailVerifiedComponent },
      { path: 'phone-verified', component: PhoneVerifiedComponent },
      {
        path: 'phone-reset-password',
        component: PhoneVerificationResetPasswordComponent,
      },
      {
        path: 'reset-password-code',
        component: ResetPasswordPhoneCodeComponent,
      },
      {
        path: 'reset-password-verified',
        component: ResetPasswordSuccessfulComponent,
      },
    ],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class AuthRoutingModule {}
