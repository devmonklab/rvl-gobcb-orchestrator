import {
  HttpClient,
  HttpEvent,
  HttpEventType,
  HttpHeaders,
  HttpParams,
} from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from 'environments/environment';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

@Injectable({
  providedIn: 'root',
})
export class ApiService {
  private baseUrl: string;

  constructor(private http: HttpClient) {
    this.baseUrl = environment.services.bookings;
  }

  /**
   * Generic GET method to retrieve resources
   */
  getAll<T>(
    path: string,
    queryParams?: Record<string, any>,
    options?: { cache?: boolean; version?: string; overwriteBase?: string }
  ): Observable<T[]> {
    const url = this.constructUrl(path, options?.overwriteBase);
    return this.http
      .get<T[]>(url, {
        headers: this.constructHeaders(options),
        params: this.constructQueryParams(queryParams),
      })
      .pipe(catchError(this.handleError));
  }

  /**
   * Generic GET method to retrieve a single resource
   */
  getOne<T>(
    path: string,
    id: string | number,
    queryParams?: Record<string, any>,
    options?: { cache?: boolean; version?: string; overwriteBase?: string }
  ): Observable<T> {
    const url = this.constructUrl(`${path}/${id}`, options?.overwriteBase);
    return this.http
      .get<T>(url, {
        headers: this.constructHeaders(options),
        params: this.constructQueryParams(queryParams),
      })
      .pipe(catchError(this.handleError));
  }

  /**
   * POST method
   */
  post<T>(
    path: string,
    body: any,
    queryParams?: Record<string, any>,
    options?: { version?: string; overwriteBase?: string }
  ): Observable<T> {
    const url = this.constructUrl(path, options?.overwriteBase);
    return this.http
      .post<T>(url, body, {
        headers: this.constructHeaders(options),
        params: this.constructQueryParams(queryParams),
      })
      .pipe(catchError(this.handleError));
  }

  /**
   * PUT method
   */
  put<T>(
    path: string,
    body: any,
    queryParams?: Record<string, any>,
    options?: { version?: string; overwriteBase?: string }
  ): Observable<T> {
    const url = this.constructUrl(path, options?.overwriteBase);
    return this.http
      .put<T>(url, body, {
        headers: this.constructHeaders(options),
        params: this.constructQueryParams(queryParams),
      })
      .pipe(catchError(this.handleError));
  }

  /**
   * PATCH method
   */
  patch<T>(
    path: string,
    body: any,
    queryParams?: Record<string, any>,
    options?: { version?: string; overwriteBase?: string }
  ): Observable<T> {
    const url = this.constructUrl(path, options?.overwriteBase);
    return this.http
      .patch<T>(url, body, {
        headers: this.constructHeaders(options),
        params: this.constructQueryParams(queryParams),
      })
      .pipe(catchError(this.handleError));
  }

  /**
   * DELETE method
   */
  delete<T>(
    path: string,
    id?: string | number,
    queryParams?: Record<string, any>,
    options?: { version?: string; overwriteBase?: string }
  ): Observable<T> {
    const url = this.constructUrl(
      `${path}/${id || ''}`,
      options?.overwriteBase
    );
    return this.http
      .delete<T>(url, {
        headers: this.constructHeaders(options),
        params: this.constructQueryParams(queryParams),
      })
      .pipe(catchError(this.handleError));
  }

  /**
   * File Upload
   */
  uploadFile<T>(
    path: string,
    file: File,
    queryParams?: Record<string, any>,
    options?: { version?: string; overwriteBase?: string }
  ): Observable<T> {
    const url = this.constructUrl(path, options?.overwriteBase);
    const formData = new FormData();
    formData.append('file', file);

    return this.http
      .post<T>(url, formData, {
        headers: this.constructHeaders(options, true),
        params: this.constructQueryParams(queryParams),
        reportProgress: true,
        observe: 'events',
      })
      .pipe(
        map((event) => {
          if (event.type === HttpEventType.Response) {
            return event.body as T; // Extract the body from the response
          }
          return null as any; // Return null for other event types
        }),
        catchError(this.handleError)
      );
  }

  /**
   * File Download
   */
  downloadFile(
    path: string,
    queryParams?: Record<string, any>,
    options?: { version?: string; overwriteBase?: string }
  ): Observable<Blob> {
    const url = this.constructUrl(path, options?.overwriteBase);
    return this.http
      .get(url, {
        headers: this.constructHeaders(options),
        params: this.constructQueryParams(queryParams),
        responseType: 'blob',
      })
      .pipe(catchError(this.handleError));
  }

  /**
   * Helper method to construct headers
   */
  private constructHeaders(
    options?: { cache?: boolean; version?: string },
    isFileUpload: boolean = false
  ): HttpHeaders {
    let headers = new HttpHeaders();
    if (options?.version) {
      headers = headers.set('version', options.version);
    }
    if (options?.cache !== undefined) {
      headers = headers.set(
        'Cache-Control',
        options.cache ? 'public' : 'no-cache'
      );
    }
    if (!isFileUpload) {
      headers = headers.set('Content-Type', 'application/json');
    }
    return headers;
  }

  /**
   * Helper method to construct query parameters
   */
  private constructQueryParams(params?: Record<string, any>): HttpParams {
    let httpParams = new HttpParams();
    if (params) {
      Object.keys(params).forEach((key) => {
        if (params[key] !== undefined && params[key] !== null) {
          httpParams = httpParams.set(key, params[key]);
        }
      });
    }
    return httpParams;
  }

  /**
   * Helper method to construct URLs
   */
  private constructUrl(path: string, overwriteBase?: string): string {
    return `${overwriteBase || this.baseUrl}/${path}`;
  }

  /**
   * Error Handler
   */
  private handleError(error: any): Observable<never> {
    return throwError(() => new Error(error.message || 'Server Error'));
  }
}
