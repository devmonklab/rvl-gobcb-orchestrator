import {
  Component,
  inject,
  Inject,
  OnInit,
  ViewEncapsulation,
} from '@angular/core';
import {
  ActivatedRoute,
  NavigationEnd,
  Router,
  RouterEvent,
} from '@angular/router';
import { fromEvent, Observable, Subscription } from 'rxjs';
import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { filter, map, startWith } from 'rxjs/operators';
import { HANDHELD_DEVICE_BREAKPOINTS } from '../../constants/handheld-device-breakpoints';
import { DOCUMENT } from '@angular/common';
import { CognitoService } from '@modules/shared/services/cognito.service';
import { UserProfile } from '@modules/core/models/user-profile';
import { StorageService } from '@modules/core/services/storage.service';
import { IdentityStoreService } from '@modules/core/modules/identity/store/identity-store.service';
import { MobileApplicationModalComponent } from '../mobile-appliation-modal/mobile-application-modal.component';
import { MatDialog } from '@angular/material/dialog';
import { LanguageService } from '@modules/shared/services/language.service';

@Component({
  selector: 'default-layout',
  templateUrl: './default.component.html',
  styleUrls: ['./default.component.scss'],
  encapsulation: ViewEncapsulation.None,
  standalone: false,
})
export class DefaultLayoutComponent implements OnInit {
  currentPath: string;
  handheldDeviceBreakpointState$: Observable<BreakpointState>;
  scrolled$: Observable<boolean>;
  currentUrl$: Observable<string>;
  emailVerified: boolean = true;
  userProfile: UserProfile = null;
  firsttime: boolean = false;
  isIOSDevice: boolean = false;

  private readonly cognitoService = inject(CognitoService);
  private readonly router: Router = inject(Router);
  private readonly activatedRoute: ActivatedRoute = inject(ActivatedRoute);
  private readonly breakpointObserver: BreakpointObserver = inject(BreakpointObserver);
  private readonly identity: IdentityStoreService = inject(IdentityStoreService);
  private readonly storage: StorageService = inject(StorageService);
  private readonly dialog: MatDialog = inject(MatDialog);
  private readonly languageService = inject(LanguageService);

  isAuthenticated: boolean = false;
  private authSubscription: Subscription;
  isLoading: boolean = true; // Track loading state
  constructor(@Inject(DOCUMENT) private document: Document) { }

  ngOnInit() {
    this.authSubscription = this.cognitoService.isAuthenticated$.subscribe(
      (authStatus: boolean) => {
        this.isAuthenticated = authStatus;
        if (this.isAuthenticated) {
          this.identity.getUserProfile().subscribe(profile => {
            this.userProfile = profile;
          });
        }
      }
    );
    this.currentUrl$ = this.router.events.pipe(
      startWith('initialRoute' as any), // this is needed as first router events got missed due to component rendering after first route
      filter(
        (routeEvent: RouterEvent | string) =>
          Boolean(routeEvent instanceof NavigationEnd) ||
          routeEvent === 'initialRoute'
      ),
      map(() => this.router.url.toString())
    );
    this.handheldDeviceBreakpointState$ = this.breakpointObserver
      .observe(HANDHELD_DEVICE_BREAKPOINTS)
      .pipe(map((breakPointState: BreakpointState) => breakPointState));

    this.scrolled$ = fromEvent(this.document, 'scroll').pipe(
      map(() => {
        const scrollingElement =
          this.document.scrollingElement || this.document.documentElement;
        return Boolean(scrollingElement.scrollTop > 50);
      })
    );

    this.currentPath = this.activatedRoute?.firstChild?.snapshot?.routeConfig?.path;

    this.isIOSDevice = this.isIOS()

    this.firsttime = this.storage.getItem('rvl_firsttime');
    if (this.storage.getItem('rvl_firsttime') == null || this.storage.getItem('rvl_firsttime') == undefined) {
      this.firsttime = true;
      this.storage.setItem('rvl_firsttime', true);

      this.handheldDeviceBreakpointState$.subscribe((breakPointState: BreakpointState) => {
        if (breakPointState.matches) {
          this.mobileApplicationDialog();
        }
      });
    }
    else this.storage.setItem('rvl_firsttime', false);

  }

  mobileApplicationDialog() {

    const dialogRef = this.dialog.open(MobileApplicationModalComponent, {
      width: '420px',
      panelClass: 'complete-payment-modal',
      disableClose: true,
      data: {
        isIOSDevice: this.isIOSDevice
      }
    });

    dialogRef.afterClosed().subscribe(() => { });

  }

  public isLoginPage(): boolean {
    return this.router.url === '/auth/login';
  }

  public signOutUser(): void {
    // SSO users have amplify-signin-with-hostedUI=true, which causes Amplify to
    // redirect to Cognito's /logout endpoint. Use skipFederatedLogout to prevent
    // that redirect and handle navigation ourselves.
    const isSSOUser = this.storage.getItem('was_sso_login') === 'true';
    this.cognitoService
      .signOut(isSSOUser ? { skipFederatedLogout: true } : undefined)
      .then(() => {
        this.storage.removeItem('rvl_cognito_auth');
        this.identity.clearUserProfile();
        const currentLang = this.languageService.getCurrentLanguage();
        this.router.navigate(['/', currentLang, 'auth', 'login']);
      })
      .catch((_e) => { });
  }

  toggleScroll($event: boolean) {
    return true;
  }

  isIOS(): boolean {
    // Check if the device is running 
    return [
      'iPad Simulator',
      'iPhone Simulator',
      'iPod Simulator',
      'iPad',
      'iPhone',
      'iPod'
    ].includes(navigator.platform)
      // iPad on iOS 13 detection
      || (navigator.userAgent.includes("Mac") && "ontouchend" in document)
  }

  ngOnDestroy(): void {
    if (this.authSubscription) {
      this.authSubscription.unsubscribe();
    }
  }
}
