// SANDBOX-ONLY. The single boundary between the portal and the fake server: every API call is answered
// here, static assets pass through to the dev server.
import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest, HttpResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { from, Observable } from 'rxjs';
import { Reply, handle } from './api';
import { buildFile } from './documents';

const API = /^\/sandbox\/[a-z]+(?=\/)/;

@Injectable()
export class SandboxInterceptor implements HttpInterceptor {
  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    if (!API.test(req.url)) return next.handle(req);
    return from(this.answer(req));
  }

  private async answer(req: HttpRequest<any>): Promise<HttpResponse<any>> {
    const url = new URL(req.urlWithParams, location.origin);
    const path = url.pathname.replace(API, '');
    const body = req.body instanceof FormData ? await readForm(req.body) : req.body;
    await new Promise((done) => setTimeout(done, 250)); // long enough for the loading states to show
    const reply: Reply = handle(req.method, path, url.searchParams, body);
    if (reply.status >= 400) {
      if (reply.status === 501) console.warn(reply.body.title);
      throw new HttpErrorResponse({ status: reply.status, error: reply.body, url: req.url });
    }
    return new HttpResponse({ status: 200, body: reply.file ? await buildFile(reply.file) : reply.body, url: req.url });
  }
}

/** Chat messages arrive as multipart; keep a small attachment as a data URL. */
async function readForm(form: FormData): Promise<any> {
  const body: any = {};
  for (const [key, value] of Array.from((form as any).entries()) as Array<[string, string | File]>) {
    if (typeof value === 'string') {
      body[key] = value;
    } else {
      // shortcut: localStorage holds ~5 MB, so only files under 1 MB keep their content.
      const data = value.size < 1_000_000 ? await dataUrl(value) : 'data:text/plain,Attachment%20too%20large%20for%20the%20demo';
      body.attachment = { attachmentFilePath: `sandbox/${value.name}`, attachmentFileName: value.name, attachmentContentType: value.type, attachmentFileSize: value.size, attachmentData: data };
    }
  }
  return body;
}

const dataUrl = (file: Blob): Promise<string> =>
  new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result as string);
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(file);
  });
