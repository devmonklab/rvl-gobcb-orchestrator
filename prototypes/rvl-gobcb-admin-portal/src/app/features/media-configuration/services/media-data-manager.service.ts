import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { tap, shareReplay, map, catchError } from 'rxjs/operators';
import { MediaConfigurationService } from './media-configuration.service';
import { MediaConfigurationPageType } from '../models/media-configuration-type';

@Injectable({
  providedIn: 'root'
})
export class MediaDataManagerService {
  private landingPageData$ = new BehaviorSubject<any[]>([]);
  private isLoading$ = new BehaviorSubject<boolean>(false);
  private lastFetchTime = 0;
  private cacheDuration = 2 * 60 * 1000;

  constructor(private mediaConfigurationService: MediaConfigurationService) {}

  getLoadingState(): Observable<boolean> {
    return this.isLoading$.asObservable();
  }

  getDataByType(type: MediaConfigurationPageType): Observable<any[]> {
    this.loadDataIfNeeded();
    return this.landingPageData$.pipe(
      map(data => data.filter(item => item.type === type)
        .sort((a, b) => a.displayOrder - b.displayOrder))
    );
  }

  getAllData(): Observable<any[]> {
    this.loadDataIfNeeded();
    return this.landingPageData$.asObservable();
  }

  refreshData(): Observable<any[]> {
    return this.loadData(true);
  }

  loadDataIfNeeded(): void {
    const now = Date.now();
    const shouldRefresh = now - this.lastFetchTime > this.cacheDuration;
    const hasNoData = this.landingPageData$.value.length === 0;
    
    if (shouldRefresh || hasNoData) {
      this.loadData().subscribe({
        error: (error) => {
          console.warn('MediaDataManagerService: Failed to load data', error);
        }
      });
    }
  }

  loadData(force = false): Observable<any[]> {
    if (this.isLoading$.value && !force) {
      return this.landingPageData$.asObservable();
    }

    this.isLoading$.next(true);
    
    return this.mediaConfigurationService.getLandingPageList().pipe(
      tap((data: any[]) => {
        this.landingPageData$.next(data);
        this.lastFetchTime = Date.now();
        this.isLoading$.next(false);
      }),
      catchError((error) => {
        this.isLoading$.next(false);
        throw error; 
      }),
      shareReplay(1)
    );
  }

  updateLocalData(updatedItem: any, operation: 'create' | 'update' | 'delete'): void {
    const currentData = this.landingPageData$.value;
    let newData: any[];

    switch (operation) {
      case 'create':
        newData = [...currentData, updatedItem];
        break;
      case 'update':
        newData = currentData.map(item => 
          item.id === updatedItem.id ? { ...item, ...updatedItem } : item
        );
        break;
      case 'delete':
        newData = currentData.filter(item => item.id !== updatedItem.id);
        break;
      default:
        newData = currentData;
    }

    this.landingPageData$.next(newData);
  }

  clearCache(): void {
    this.landingPageData$.next([]);
    this.lastFetchTime = 0;
  }

  setCacheDuration(durationMs: number): void {
    this.cacheDuration = durationMs;
  }

  handleAuthError(): void {
    this.cacheDuration = 30 * 1000;
    this.clearCache();
  }
}