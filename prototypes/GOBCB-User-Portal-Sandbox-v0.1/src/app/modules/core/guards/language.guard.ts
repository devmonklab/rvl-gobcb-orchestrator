import { Injectable } from '@angular/core';
import { CanActivate, ActivatedRouteSnapshot, Router } from '@angular/router';
import { LanguageService } from '@modules/shared/services/language.service';
import { NavigationService } from '@modules/shared/services/navigation.service';

@Injectable({
  providedIn: 'root'
})
export class LanguageGuard implements CanActivate {
  constructor(
    private languageService: LanguageService,
    private router: Router,
    private navigationService: NavigationService
  ) {}

  canActivate(route: ActivatedRouteSnapshot): boolean {
    const lang = route.paramMap.get('lang');

    if (lang && this.languageService.isLanguageSupported(lang)) {
      return true;
    }

    // If invalid language, redirect to default language
    const savedLanguage = localStorage.getItem('selectedLanguage') || 'en';
    const currentPath = route.url.map(segment => segment.path).join('/');
    this.router.navigate([`/${savedLanguage}`, currentPath]);
    return false;
  }
}
