import { Injectable, inject } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { StorageService } from '@modules/core/services/storage.service';
export interface IUser {email:string;password:string;showPassword?:boolean;code?:string;name?:string;}
@Injectable({providedIn:'root'})
export class CognitoService {
 private storage=inject(StorageService);
 private authenticationSubject=new BehaviorSubject<boolean>(this.storage.getItem('rvl_cognito_auth')==='true');
 get isAuthenticated$(){return this.authenticationSubject.asObservable();}
 async signIn(user:IUser):Promise<any>{if(user.email!=='+8801700000011'||user.password!=='Demo@1234')throw new Error('Use the sandbox demo credentials.');this.storage.setItem('rvl_cognito_auth','true');this.authenticationSubject.next(true);return 'Sign-in successful.';}
 async isAuthenticated(){return this.authenticationSubject.value;}
 async getAccessToken(){if(!this.authenticationSubject.value)throw new Error('Not signed in');return 'sandbox.'+btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600,sub:'demo-user'}))+'.local';}
 async refreshSession(){return this.getAccessToken();}
 async getUser():Promise<any>{return {username:'demo-user',attributes:{sub:'demo-user',name:'Tanvir Ahmed',phone_number:'+8801700000011'}};}
 async signOut(options?:any){this.storage.removeItem('rvl_cognito_auth');this.authenticationSubject.next(false);}
 federatedSignOut(){void this.signOut();}
 async confirmMFA(user:any,code:string){throw new Error('MFA is not simulated');}
 async updateUser(user:any){throw new Error('Not simulated');}
 async changePassword(...args:any[]):Promise<string>{throw new Error('Password change is not simulated');}
 async forgotPassword(...args:any[]):Promise<string>{throw new Error('Password reset is not simulated');}
 async handleAuthCallback():Promise<any>{throw new Error('OneID is not simulated');}
 async refreshAuthState(){return this.isAuthenticated();}
 async federatedSignIn(...args:any[]):Promise<any>{throw new Error('OneID is not simulated');}
 getOAuthUrl(...args:any[]):string{throw new Error('OneID is not simulated');}
 async exchangeCodeForTokens(...args:any[]):Promise<any>{throw new Error('OneID is not simulated');}
 storeTokensInAmplifyFormat(tokens:any):void{throw new Error('OneID is not simulated');}
}
