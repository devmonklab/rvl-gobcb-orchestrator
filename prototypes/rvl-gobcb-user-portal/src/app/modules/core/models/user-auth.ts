export class SignInPayload {
    email: string;
    password: string;
  }
  
  export class forgotPasswordPayload {
    email: string;
    clientId: string;
  }
  
  export class changePasswordPayload {
    currentPassword: string;
    newPassword: string;
  }
  
  
  // export class SignUpPayload {
  //   given_name: string;
  //   family_name: string;
  //   email: string;
  //   phone_number: string;
  //   password: string;
  //   roles: string[];
  // }
  export class TokenResponse {
    access_token: string;
    token_type: string;
    expires_in: string;
    refresh_token: string;
  }
  
  export class RefreshTokenPayload {
    access_token: string;
    refresh_token: string;
  }

  //RVL


  export class SendOtp {
    type: string; 
    destination: string; 
  }

  export class VerifyOtp {
    type: string; 
    destination: string; 
    otp: string;
  }

  export class InitSignUpPayload {
    name: string;
    email: string;
    phone: string;
    dob: string;
    address: string;
    verification_type?: string;
    verification_id?: string;
  }
  
  export class SignUpPayload {
    user_id: string;
    password: string;
  }

  export class ResetPassword {
    phone: string; 
    otp: string; 
    password: string;
  }

  export class ResetPasswordRequest {
    phone: string;
  }