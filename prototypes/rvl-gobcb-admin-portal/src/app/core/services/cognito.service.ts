// SANDBOX-ONLY: local stand-in for the AWS Cognito service. The public API is the one
// the portal already calls; sign-in is checked against the demo accounts in
// sandbox/auth.ts (password Demo@1234, OTP 123456) instead of a user pool.
import { Injectable } from '@angular/core';
import { BehaviorSubject, of, throwError } from 'rxjs';
import {
  DEMO_OTP,
  changePassword as changeDemoPassword,
  confirmPasswordReset,
  currentUser,
  currentRoles,
  findAccount,
  passwordMeetsPolicy,
  resetDemoPasswords,
  setPasswordByUserId,
  signIn as signInDemo,
  signOut as signOutDemo,
} from '../../sandbox/auth';
export interface IUser { email:string; password:string; showPassword?:boolean; code?:string; name?:string; }
export interface TokenRefreshConfig { bufferTimeMinutes:number; }
const POLICY_MESSAGE = 'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a digit and a special character.';
const publicId = (phone: string) => `sandbox-${phone.slice(-10)}`;
@Injectable({providedIn:'root'})
export class CognitoService {
 private auth = new BehaviorSubject<boolean>(currentUser() !== null);
 isAuthenticated$=this.auth.asObservable(); refreshToken$=of('sandbox'); isTokenRefreshing=false;
 async signIn(user:IUser):Promise<any>{
  // Errors keep Cognito's shape ({ code }) because the login page maps the codes to messages.
  const account=signInDemo(user.email,user.password); this.auth.next(true); return {message:'Sign-in successful.',username:account.phone};
 }
 async signOut(){ signOutDemo(); localStorage.removeItem('globalProgramId'); this.auth.next(false); }
 async isAuthenticated(){ return currentUser() !== null; }
 async getAccessToken(){ return 'sandbox'; } async refreshAccessToken(){ return 'sandbox'; }
 /** The Cognito user object: name, phone and the custom role/program claims. */
 async getUser():Promise<any>{ return currentUser(); }
 /** Comma-separated role claim, e.g. "event_manager,ticket_manager". */
 async getCurrentUserRoles(){ return currentRoles().join(','); }
 async isInCSRole(){ return currentRoles().includes('customer_support'); }
 async confirmMFA(user:IUser,code:string){ return 'sandbox'; }
 /** Login step 1. As with a real user pool, the response does not reveal whether the phone is enrolled. */
 sendLoginOtp(destination:string){ return of({status_message:'otp_generated_and_enqueued_successfully'}); }
 /** Login step 2 and the forgot-password OTP check; the demo OTP is 123456. */
 verifyLoginOTP(otp:string,destination:string){
  if(String(otp)!==DEMO_OTP || !findAccount(destination)) return throwError(()=>({error:{status_message:'invalid_otp'}}));
  return of({status_message:'sms_otp_verified_successfully',user_id:publicId(findAccount(destination)!.phone)});
 }
 async changePassword(oldPassword:string,newPassword:string){
  const user=currentUser(); if(!user) throw {error:{title:'Your session has expired. Please sign in again.'}};
  try{ changeDemoPassword(user.attributes.phone_number,oldPassword,newPassword); return 'Password updated.'; }
  catch(error:any){ if(error?.code==='NotAuthorizedException') throw 'Current password is wrong.'; if(error?.code==='InvalidPasswordException') throw {error:{title:POLICY_MESSAGE}}; throw error; }
 }
 async updateUser(user:IUser){ return 'Updated.'; }
 /** Forgot password, step 1. No SMS is sent; the OTP is 123456. */
 async forgotPassword(username:string){ return 'OTP sent.'; }
 async confirmForgotPassword(username:string,code:string,newPassword:string){ confirmPasswordReset(username,code,newPassword); return 'Password updated.'; }
 /** Forgot password, last step. */
 submitPassword(payload:any){
  try{ setPasswordByUserId(payload?.userId,payload?.password); }
  catch(error:any){ return throwError(()=>({error:{title:error?.code==='InvalidPasswordException'?POLICY_MESSAGE:'Invalid request. Please start again.'}})); }
  return of({status_message:'password_updated_successfully'});
 }
 sendOtp(phoneNo:any){ return throwError(()=>({error:{title:'Not available in the sandbox.'}})); }
 /** Restores the demo passwords; called when demo data is reset. */
 resetDemoPasswords(){ resetDemoPasswords(); }
}
