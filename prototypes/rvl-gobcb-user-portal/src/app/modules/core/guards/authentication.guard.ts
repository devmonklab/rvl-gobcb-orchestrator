import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { StorageService } from '../services/storage.service';
import { NavigationService } from '@modules/shared/services/navigation.service';

export const AuthGuard: CanActivateFn = () => {
  const router: Router = inject(Router);
  const storage: StorageService = inject(StorageService);
  const navigationService: NavigationService = inject(NavigationService);

  const isAuthenticated = storage.getItem('rvl_cognito_auth') === 'true';
  if (!isAuthenticated) {
    navigationService.navigate(['auth', 'login']);
    return false; // Return false to stop navigation
  }
  
  return true; // Return true to allow navigation
};