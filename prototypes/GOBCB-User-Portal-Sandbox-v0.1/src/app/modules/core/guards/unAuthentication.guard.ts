import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { CognitoService } from '@modules/shared/services/cognito.service';
import { NavigationService } from '@modules/shared/services/navigation.service';

export const UnAuthGuard: CanActivateFn = async () => {
  const cognitoService: CognitoService = inject(CognitoService);
  const router: Router = inject(Router);
  const navigationService: NavigationService = inject(NavigationService);

  // Allow SSO popup windows to load the login page for OAuth callback processing.
  // Without this, Amplify may process the OAuth code before this guard runs,
  // causing the guard to redirect the popup to home instead of letting
  // the login component handle the callback and close the popup.
  const urlParams = new URLSearchParams(window.location.search);
  if (window.name === 'OneID Login' || urlParams.get('code')) {
    return true;
  }

  try {
    const isAuthenticated = await cognitoService.isAuthenticated();
    if (!isAuthenticated) {
      return true; // Allow access to unauthenticated routes
    } else {
      await navigationService.navigate([]); // Redirect authenticated users to home or dashboard
      return false;
    }
  } catch (error) {
    return true;
  }
};
