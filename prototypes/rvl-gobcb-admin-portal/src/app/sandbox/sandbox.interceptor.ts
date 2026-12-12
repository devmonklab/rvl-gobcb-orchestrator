// GOBCB sandbox — the single boundary between the real portal and the in-memory backend.
// SANDBOX-ONLY file: none of this exists in the real portal.
//
// API calls (/admin|booking|ticketing|userissue/api/v1/…) are answered by the route table
// in router.ts; anything the table does not know fails closed with 501 and a console
// warning. Static assets pass through to the dev server.
import { Injectable } from '@angular/core';
import { HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Observable } from 'rxjs';
import { bootSandbox } from './bootstrap';
import { dispatch } from './router';

bootSandbox();

@Injectable()
export class SandboxInterceptor implements HttpInterceptor {
  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    return dispatch(req) ?? next.handle(req);
  }
}
