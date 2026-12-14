import {
  InitSignUpPayload,
  ResetPassword,
  ResetPasswordRequest,
  SendOtp,
  SignUpPayload,
  TokenResponse,
  VerifyOtp,
} from '@modules/core/models/user-auth';
import { UpdateProfile, UserProfile } from '@modules/core/models/user-profile';
import { createActionGroup, emptyProps, props } from '@ngrx/store';
export const IdentityActions = createActionGroup({
  source: 'Identity',
  events: {
    // 'Load User Profile Init': emptyProps(),
    // 'Load User Profile Success': props<{ userProfile: UserProfile }>(),
    // 'Load User Profile Failure': emptyProps(),

    // 'Update User Profile Init': props<{ userProfile: UserProfile }>(),
    // 'Update User Profile Success': props<{ userProfile: UserProfile }>(),

    // 'Default Sign In Init': props<{ credentials: SignInPayload }>(),
    // 'Default Sign In Success': props<{ token: TokenResponse }>(),
    // 'Default Sign In Failure': emptyProps(),

    // 'Refresh Access Token Init': emptyProps(),
    // 'Refresh Access Token Success': props<{ token: TokenResponse }>(),
    // 'Refresh Access Token Failure': emptyProps(),

    'Delete Profile Init': emptyProps(),
    'Delete Profile Success': emptyProps(),
    'Delete Profile Failure': props<{ error: string }>(),

    'Sign Up Init': props<{ signUpPayload: SignUpPayload }>(),
    'Sign Up Success': props<{
      signUpPayload: SignUpPayload;
      success: string;
    }>(),
    'Sign Up Failure': props<{ error: string }>(),

    'Init Sign Up Init': props<{ initSignUpPayload: InitSignUpPayload }>(),
    'Init Sign Up Success': props<{ initSignUpPayload: InitSignUpPayload }>(),
    'Init Sign Up Failure': props<{ error: string }>(),

    'Send OTP Email Init': props<{ sendOtp: SendOtp }>(),
    'Send OTP Email Success': emptyProps(),
    'Send OTP Email Failure': props<{ error: string }>(),

    'Send OTP Phone Init': props<{ sendOtp: SendOtp }>(),
    'Send OTP Phone Success': emptyProps(),
    'Send OTP Phone Failure': props<{ error: string }>(),

    'Verify OTP Email Init': props<{ verifyOtp: VerifyOtp }>(),
    'Verify OTP Email Success': emptyProps(),
    'Verify OTP Email Failure': props<{ error: string }>(),

    'Verify OTP Phone Init': props<{ verifyOtp: VerifyOtp }>(),
    'Verify OTP Phone Success': props<{ userid: string }>(),
    'Verify OTP Phone Failure': props<{ error: string }>(),

    'Password Reset Request Init': props<{ resetPasswordRequest: ResetPasswordRequest }>(),
    'Password Reset Request Success': props<{ resetPasswordRequest: ResetPasswordRequest }>(),
    'Password Reset Request Failure': props<{ error: string }>(),

    'Password Reset Init': props<{ resetPassword: ResetPassword }>(),
    'Password Reset Success': emptyProps(),
    'Password Reset Failure': props<{ error: string }>(),

    'Clear Auth Error': emptyProps(),

    'Clear Auth Success': emptyProps(),

    'Auth Loader Init': emptyProps(),
    'Auth Loader Exit': emptyProps(),

    'Fetch User Profile Init': emptyProps(),
    'Fetch User Profile Success': props<{ userProfile: UserProfile }>(),
    'Fetch User Profile Failure': emptyProps(),

    'Update User Profile Init': props<{ updateProfile: UpdateProfile }>(),
    'Update User Profile Success': props<{ success: string }>(),
    'Update User Profile Failure': props<{ error: string }>(),

    'Clear User Profile': emptyProps(),

    // 'Default Sign Up Init': props<{ signupModal: SignUpPayload }>(),
    // 'Default Sign Up Success': props<{ userProfile: UserProfile }>(),
    // 'Default Sign Up Failure': emptyProps(),

    // 'Sign out User Init': emptyProps(),
    // 'Sign out User Success': emptyProps(),

    // 'Change Password Init': props<{ payload: changePasswordPayload }>(),
    // 'Change Password Success': emptyProps(),
    // 'Change Password Failure': emptyProps(),

    // 'Reset Password Init': props<{ payload: ResetPasswordRequest }>(),
    // 'Reset Password Success': emptyProps(),
    // 'Reset Password Failure': emptyProps(),

    'Register SSO User Init': props<{ cognitoUser: any }>(),
    'Register SSO User Success': props<{ userProfile: UserProfile }>(),
    'Register SSO User Failure': props<{ error: string }>(),

    'Save Token': props<{ token: TokenResponse }>(),
    'Remove Token': emptyProps(),
  },
});
