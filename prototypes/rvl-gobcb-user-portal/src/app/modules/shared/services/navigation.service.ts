import { Injectable, inject } from '@angular/core';
import { Router, NavigationExtras } from '@angular/router';
import { LanguageService } from './language.service';

@Injectable({
  providedIn: 'root'
})
export class NavigationService {
  private readonly router = inject(Router);
  private readonly languageService = inject(LanguageService);

  /**
   * Navigate to a route with automatic language prefix
   * @param commands - Route segments without language (e.g., ['auth', 'login'])
   * @param extras - Optional navigation extras
   */
  navigate(commands: any[], extras?: NavigationExtras): Promise<boolean> {
    const lang = this.getCurrentLanguageFromUrl();
    const commandsWithLang = ['/', lang, ...commands];
    return this.router.navigate(commandsWithLang, extras);
  }

  /**
   * Navigate by URL with automatic language prefix
   * @param url - URL without language prefix (e.g., 'auth/login')
   * @param extras - Optional navigation extras
   */
  navigateByUrl(url: string, extras?: NavigationExtras): Promise<boolean> {
    const lang = this.getCurrentLanguageFromUrl();
    const urlWithLang = `/${lang}/${url.replace(/^\//, '')}`;
    return this.router.navigateByUrl(urlWithLang, extras);
  }

  /**
   * Get current language from URL to avoid race conditions
   * Falls back to localStorage or default 'en'
   */
  private getCurrentLanguageFromUrl(): string {
    const currentUrl = this.router.url;
    const urlSegments = currentUrl.split('/');
    return (urlSegments[1] && this.languageService.isLanguageSupported(urlSegments[1]))
      ? urlSegments[1]
      : (localStorage.getItem('selectedLanguage') || 'en');
  }

  /**
   * Get the current language (useful for template bindings)
   */
  getCurrentLanguage(): string {
    return this.getCurrentLanguageFromUrl();
  }
}
