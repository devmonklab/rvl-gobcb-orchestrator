import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

@Injectable({
  providedIn: 'root',
})
export class StorageService {
  constructor(@Inject(PLATFORM_ID) private platformId: any) {}

  setItem(key: string, value: any): void {
    if (isPlatformBrowser(this.platformId)) localStorage.setItem(key, JSON.stringify(value));
  }

  getItem(key: string): any {
    if (isPlatformBrowser(this.platformId)) 
      {
        const itemStr = localStorage.getItem(key);
        if(itemStr) {
          const item = JSON.parse(itemStr);
          return item;
        }
        else return null;
      }
  }

  removeItem(key: string): void {
    if (isPlatformBrowser(this.platformId)) localStorage.removeItem(key);
  }

  clear(): void {
    if (isPlatformBrowser(this.platformId)) localStorage.clear();
  }
}
