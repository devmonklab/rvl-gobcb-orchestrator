import { NgModule } from '@angular/core';
import { SharedModule } from '@modules/shared/shared.module';
import { AuthRoutingModule } from './auth-routing.module';
import { AuthPageComponent } from './pages/auth-page.component';
import { AuthBannerComponent } from './components/auth-banner/auth-banner.component';
import { UserRegistrationComponent } from './components/user-registration/user-registration.component';
import { UserLoginComponent } from './components/user-login/user-login.component';
import { EmailVerificationCodeComponent } from './components/email-verification-code/email-verification-code.component';
import { VerificationInputComponent } from './components/verification-input/verification-input.component';
import { PhoneVerificationCodeComponent } from './components/phone-verification-code/phone-verification-code.component';
import { SetPasswordComponent } from './components/set-password/set-password.component';
import { EmailVerifiedComponent } from './components/email-verified/email-verified.component';
import { PhoneVerifiedComponent } from './components/phone-verified/phone-verified.component';
import { PhoneVerificationResetPasswordComponent } from './components/phone-verification-reset-password/phone-verification-reset-password.component';
import { ResetPasswordPhoneCodeComponent } from './components/reset-password-phone-code/reset-password-phone-code.component';
import { ResetPasswordSuccessfulComponent } from './components/reset-password-successful/reset-password-successful.component';

@NgModule({
  declarations: [
    AuthPageComponent,
    AuthBannerComponent,
    UserRegistrationComponent,
    UserLoginComponent,
    EmailVerificationCodeComponent,
    PhoneVerificationCodeComponent,
    VerificationInputComponent,
    SetPasswordComponent,
    EmailVerifiedComponent,
    PhoneVerifiedComponent,
    PhoneVerificationResetPasswordComponent,
    ResetPasswordPhoneCodeComponent,
    ResetPasswordSuccessfulComponent,
  ],
  imports: [SharedModule, AuthRoutingModule],
  exports: [],
  providers: [],
})
export class AuthModule {}
