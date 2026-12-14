import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BehaviorSubject } from 'rxjs';
import { Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';

@Injectable({
  providedIn: 'root',
})
export class LanguageService {
  private currentLanguageSubject = new BehaviorSubject<string>('en');
  public currentLanguage$ = this.currentLanguageSubject.asObservable();

  private availableLanguages = [
    { code: 'en', name: 'English', nativeName: 'English', flag: 'assets/icons/uk-flag.png' },
    { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', flag: 'assets/icons/bd-flag.png' }
  ];

  private snackBar = inject(MatSnackBar);
  private router = inject(Router);

  constructor(private translate: TranslateService) {
    this.initializeLanguage();
    this.listenToRouteChanges();
  }

  private initializeLanguage(): void {
    // Extract language from URL
    const urlLang = this.getLanguageFromUrl();
    const savedLanguage = localStorage.getItem('selectedLanguage') || 'en';
    const initialLang = urlLang || savedLanguage;

    this.translate.setDefaultLang('en');
    this.switchLanguage(initialLang, false, false);
  }

  private listenToRouteChanges(): void {
    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(() => {
        const urlLang = this.getLanguageFromUrl();
        if (urlLang && urlLang !== this.getCurrentLanguage()) {
          this.switchLanguage(urlLang, false);
        }
      });
  }

  private getLanguageFromUrl(): string | null {
    const urlSegments = this.router.url.split('/');
    const langSegment = urlSegments[1];
    return this.isLanguageSupported(langSegment) ? langSegment : null;
  }

  switchLanguage(lang: string, showConfirmation: boolean = true, updateUrl: boolean = true): void {
    if (this.isLanguageSupported(lang)) {
      const previousLang = this.getCurrentLanguage();

      this.translate.use(lang).subscribe(() => {
        if (showConfirmation && previousLang !== lang) {
          this.translate.get('MESSAGES.LANGUAGE_SWITCHED').subscribe((message: string) => {
            this.snackBar.open(message, '✕', {
              duration: 2500,
              horizontalPosition: 'center',
              verticalPosition: 'top',
              panelClass: ['language-switch-snackbar', 'transparent-snackbar']
            });
          });
        }
      });

      this.currentLanguageSubject.next(lang);
      localStorage.setItem('selectedLanguage', lang);

      // Set document direction for RTL languages if needed
      document.documentElement.setAttribute('lang', lang);
      if (lang === 'bn') {
        document.documentElement.setAttribute('dir', 'ltr'); // Bengali is LTR
      }

      // Update URL with new language
      if (updateUrl) {
        this.updateUrlWithLanguage(lang);
      }
    }
  }

  private updateUrlWithLanguage(lang: string): void {
    const currentUrl = this.router.url;
    const urlSegments = currentUrl.split('/');

    // Check if first segment is a language code
    if (urlSegments.length > 1 && this.isLanguageSupported(urlSegments[1])) {
      urlSegments[1] = lang;
    } else {
      // Insert language code at the beginning
      urlSegments.splice(1, 0, lang);
    }

    const newUrl = urlSegments.join('/');
    this.router.navigateByUrl(newUrl);
  }

  getCurrentLanguage(): string {
    return this.currentLanguageSubject.value;
  }

  getAvailableLanguages() {
    return this.availableLanguages;
  }

  isLanguageSupported(lang: string): boolean {
    return this.availableLanguages.some(language => language.code === lang);
  }

  getLanguageName(code: string): string {
    const language = this.availableLanguages.find(lang => lang.code === code);
    return language ? language.name : code;
  }

  getLanguageNativeName(code: string): string {
    const language = this.availableLanguages.find(lang => lang.code === code);
    return language ? language.nativeName : code;
  }

  getLanguageFlag(code: string): string {
    const language = this.availableLanguages.find(lang => lang.code === code);
    return language ? language.flag : '';
  }

  getCurrentLanguageFlag(): string {
    const currentLang = this.getCurrentLanguage();
    const flag = this.getLanguageFlag(currentLang);
    return flag;
  }
}
