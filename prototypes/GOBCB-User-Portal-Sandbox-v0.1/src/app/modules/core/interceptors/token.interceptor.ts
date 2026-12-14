// import {
//   HttpErrorResponse,
//   HttpEvent,
//   HttpHandler,
//   HttpInterceptor,
//   HttpRequest,
// } from '@angular/common/http';
// import { inject, Injectable } from '@angular/core';
// import { BehaviorSubject, from, Observable, throwError } from 'rxjs';
// import { catchError, filter, switchMap, take, tap } from 'rxjs/operators';
// import { CognitoService } from '@modules/shared/services/cognito.service';
// import { environment } from 'environments/environment';
// import { StorageService } from '../services/storage.service';

// @Injectable()
// export class TokenInterceptor implements HttpInterceptor {
//   private refreshInProgress = false;
//   private refreshTokenSubject: BehaviorSubject<string | null> =
//     new BehaviorSubject<string | null>(null);

//   private readonly cognitoService: CognitoService = inject(CognitoService);

//   private readonly storage: StorageService = inject(StorageService);

//   intercept(
//     request: HttpRequest<any>,
//     next: HttpHandler
//   ): Observable<HttpEvent<any>> {
//     from(this.cognitoService.isAuthenticated())
//       .pipe(
//         tap((isAuthenticated) => {
//           if (!isAuthenticated) {
//             this.storage.removeItem('rvl_cognito_auth');
//           } else {
//             this.storage.setItem('rvl_cognito_auth', 'true');
//           }
//         })
//       )
//       .subscribe();

//     const isExcluded = !(
//       request.url.includes(`${environment.services.bookings}/booking`) ||
//       request.url.includes(`${environment.services.bookings}/admin/api/v1/user-issue`) ||
//       request.url.includes(`${environment.services.tickets}/ticketing`) ||
//       request.url.includes(`${environment.services.identity}/user/my-profile`)
//     );

//     if (isExcluded) {
//       return next.handle(request);
//     }

//     return from(this.cognitoService.getAccessToken()).pipe(
//       switchMap((token: string) => {
//         const isExpired = this.tokenExpired(token);
//         if (isExpired) {
//           return this.handleTokenRefresh(request, next);
//         } else {
//           return this.addTokenToRequest(request, token, next);
//         }
//       })
//     );
//   }

//   private tokenExpired(token: string): boolean {
//     const expiry = JSON.parse(atob(token.split('.')[1])).exp;
//     return Math.floor(new Date().getTime() / 1000) >= expiry;
//   }

//   private addTokenToRequest(
//     request: HttpRequest<any>,
//     token: string,
//     next: HttpHandler
//   ): Observable<HttpEvent<any>> {
//     request = request.clone({
//       setHeaders: {
//         Authorization: `Bearer ${token}`,
//       },
//     });
//     return next.handle(request);
//   }

//   private handleTokenRefresh(
//     request: HttpRequest<any>,
//     next: HttpHandler
//   ): Observable<HttpEvent<any>> {
//     if (!this.refreshInProgress) {
//       this.refreshInProgress = true;
//       this.refreshTokenSubject.next(null);

//       return from(this.cognitoService.refreshSession()).pipe(
//         switchMap((newToken: string) => {
//           this.refreshInProgress = false;
//           this.refreshTokenSubject.next(newToken);
//           return this.addTokenToRequest(request, newToken, next);
//         }),
//         catchError((error: HttpErrorResponse) => {
//           this.refreshInProgress = false;
//           this.refreshTokenSubject.next(null);
//           return throwError(() => error);
//         })
//       );
//     } else {
//       return this.refreshTokenSubject.pipe(
//         filter((token) => token !== null),
//         take(1),
//         switchMap((token) =>
//           this.addTokenToRequest(request, token as string, next)
//         )
//       );
//     }
//   }
// }





import {
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest,
  HttpErrorResponse
} from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { from, Observable, throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { CognitoService } from '@modules/shared/services/cognito.service';
import { environment } from 'environments/environment';
import { StorageService } from '../services/storage.service';
import { IdentityStoreService } from '../modules/identity/store/identity-store.service';

@Injectable()
export class TokenInterceptor implements HttpInterceptor {
  private readonly cognitoService: CognitoService = inject(CognitoService);
  private readonly storage: StorageService = inject(StorageService);
  private readonly identity: IdentityStoreService = inject(IdentityStoreService);

  intercept(
    request: HttpRequest<any>,
    next: HttpHandler
  ): Observable<HttpEvent<any>> {
    const isExcluded = !(
      request.url.includes(`${environment.services.bookings}/booking`) ||
      request.url.includes(`${environment.services.bookings}/admin/api/v1/discount`) ||
      request.url.includes(`${environment.services.bookings}/admin/api/v1/user-issue`) ||
      request.url.includes(`${environment.services.userissue}/userissue/api/v1/user-issue`) ||
      request.url.includes(`${environment.services.userissue}/userissue/chathub`) ||
      request.url.includes(`${environment.services.tickets}/ticketing`) ||
      request.url.includes(`${environment.services.identity}/user/my-profile`) ||
      request.url.includes(`${environment.services.identity}/user/register-sso`) ||
      request.url.includes(`${environment.services.bookings}/event/api/v1/events/venue-details`)
    );

    if (isExcluded) {
      return next.handle(request);
    }

    return from(this.cognitoService.getAccessToken()).pipe(
      switchMap((token: string) => {
        if (this.tokenExpired(token)) {
          this.storage.removeItem('rvl_cognito_auth');
          this.identity.clearUserProfile();
          this.cognitoService.signOut({ skipFederatedLogout: true });
          return throwError(() => new HttpErrorResponse({ status: 401, statusText: 'Token expired' }));
        } else {
          return this.addTokenToRequest(request, token, next);
        }
      }),
      catchError((error) => {
        //console.log('[DEBUG TokenInterceptor] getAccessToken() FAILED. URL:', request.url, 'Error:', error);
        return throwError(() => error);
      })
    );
  }

  private tokenExpired(token: string): boolean {
    const expiry = JSON.parse(atob(token.split('.')[1])).exp;
    return Math.floor(new Date().getTime() / 1000) >= expiry;
  }

  private addTokenToRequest(
    request: HttpRequest<any>,
    token: string,
    next: HttpHandler
  ): Observable<HttpEvent<any>> {
    request = request.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
    return next.handle(request);
  }
}