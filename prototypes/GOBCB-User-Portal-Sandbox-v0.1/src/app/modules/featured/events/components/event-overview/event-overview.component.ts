import {
  ChangeDetectorRef,
  Component,
  inject,
  Input,
  OnInit,
  TemplateRef,
  ViewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { EventDetails } from '../../models/home-event';
import { CognitoService } from '@modules/shared/services/cognito.service';
import { Subscription } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { SecureTicketModalComponent } from '../secure-ticket-modal/secure-ticket-modal.component';
import { AvailableTicketTypeEnum, IsProfileCompleted } from '@modules/core/enums/Enums';
import { IdentityStoreService } from '@modules/core/modules/identity/store/identity-store.service';
import { UserProfile } from '@modules/core/models/user-profile';
import { AnalyticsService } from '@modules/shared/services/analytics.service';
import { LanguageService } from '@modules/shared/services/language.service';
import { EventPricing } from '@modules/core/interfaces/Ticket-Pricing/ticket-pricing';
import { EventStoreService } from '@modules/core/modules/events/store/event-store.service';
import { Subject, takeUntil } from 'rxjs';

@Component({
  selector: 'app-event-overview',
  templateUrl: './event-overview.component.html',
  styleUrls: ['./event-overview.component.scss'],
  standalone: false,
})
export class EventOverviewComponent implements OnInit {
  isAuthenticated: boolean;
  private readonly matDialog: MatDialog = inject(MatDialog);
  availableTicketType = AvailableTicketTypeEnum;

  @Input() event!: EventDetails;
  @ViewChild('pricingModal') pricingModal!: TemplateRef<any>;

  isModalOpen = false;
  private authSubscription: Subscription;
  private destroy$ = new Subject<void>();
  duration: string;
  userProfile: UserProfile = null;
  profileStatus: string = 'false';
  isProfileCompleted = IsProfileCompleted;
  modalProgramName: string = '';
  modalEventPricing: EventPricing[] = [];
  isPricingLoading: boolean = false;

  private readonly router: Router = inject(Router);
  private readonly cdr: ChangeDetectorRef = inject(ChangeDetectorRef);
  private readonly cognitoService = inject(CognitoService);
  private readonly identity = inject(IdentityStoreService);
  private readonly analytics = inject(AnalyticsService);
  private readonly languageService = inject(LanguageService);
  private readonly eventStoreService = inject(EventStoreService);

  ngOnInit() {
    this.identity.getUserProfile().subscribe(userProfile => {
      this.userProfile = userProfile;
      this.profileStatus = userProfile.user_data.isProfileCompleted ?? 'false';
    })

    this.authSubscription = this.cognitoService.isAuthenticated$.subscribe(
      (authStatus: boolean) => {
        this.isAuthenticated = authStatus;
      }
    );

    this.calculateDuration();
  }

  calculateDuration() {
    const start = new Date(this.event.eventStartDateTime);
    const end = new Date(this.event.eventEndDateTime);
    const durationInMilliseconds = end.getTime() - start.getTime();

    const totalMinutes = Math.floor(durationInMilliseconds / (1000 * 60));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    this.duration = `${hours} hours and ${minutes} minutes`;
    this.cdr.detectChanges();
  }

  getRoundedPrice(): number {
    return Math.round(this.event.minimumPrice);
  }

  buyTicketPage(event: EventDetails) {

    this.analytics.logButtonClick(`Buy-Ticket-Button_eventId_${event.eventId}`, this.userProfile?.user_data?.user_id);

    if (event.availabilityStatus == this.availableTicketType.ComingSoon ||
      event.availabilityStatus == this.availableTicketType.SoldOut) {
      return;
    }

    if (this.isAuthenticated) {
      if (this.event && this.event.eventId && this.profileStatus === this.isProfileCompleted.True) {
        const currentLang = this.languageService.getCurrentLanguage();
        this.router.navigate(['/', currentLang, 'tickets', this.event.eventId, 'seats']);
      }
      else if (this.profileStatus === this.isProfileCompleted.False) {
        this.secureTicketModalOpen();
      }
    } else {
      this.secureTicketModalOpen();
    }
  }

  closeModal() {
    this.isModalOpen = false;
  }

  public secureTicketModalOpen(): void {
    const dialogRef = this.matDialog.open(SecureTicketModalComponent, {
      width: '460px',
      panelClass: 'logout-modal',
      disableClose: false,
      data: { isAuthenticated: this.isAuthenticated }
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result && result.result) {
        const currentLang = this.languageService.getCurrentLanguage();
        if (result.result === 'login') {
          sessionStorage.setItem('returnUrl', this.router.url);
          this.router.navigate(['/', currentLang, 'auth', 'login']);
        } else if (result.result === 'register') {
          sessionStorage.setItem('returnUrl', this.router.url);
          this.router.navigate(['/', currentLang, 'auth', 'register']);
        }
        else if (result.result === 'profile') {
          this.router.navigate(['/', currentLang, 'user-profile']);
        }
      }
    });
  }

  toProfilePage(): void {
    const currentLang = this.languageService.getCurrentLanguage();
    this.router.navigate(['/', currentLang, 'user-profile']);
  }

  openPricingPage(): void {
    this.matDialog.closeAll();

    this.modalProgramName = '';
    this.modalEventPricing = [];

    this.matDialog.open(this.pricingModal, {
      width: '90%',
      maxWidth: '900px',
      panelClass: 'pricing-modal-dialog',
      disableClose: false
    });

    // Load from store (uses cache if available)
    this.eventStoreService.loadProgramPricing();

    // Subscribe to loading state
    this.eventStoreService.getProgramPricingLoading().pipe(
      takeUntil(this.destroy$)
    ).subscribe(loading => {
      this.isPricingLoading = loading;
      this.cdr.detectChanges();
    });

    // Subscribe to program pricing from store
    this.eventStoreService.getProgramPricing().pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (programs) => {
        if (programs && programs.length > 0) {
          const currentEventId = this.event.id;

          const program = programs.find(p =>
            p.events.some(e => e.eventId === currentEventId)
          );

          if (program) {
            this.modalProgramName = program.programName;
            this.modalEventPricing = program.events.filter(e => e.eventId === currentEventId);
            this.cdr.detectChanges();
          }
        }
      },
      error: (err) => {
        this.isPricingLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  trackByEventIndex(_index: number, item: EventPricing): number {
    return item.eventId;
  }

  shouldShowGalleryColumn(): boolean {
    return this.modalEventPricing.some(event =>
      event.galleryName && event.galleryName.trim() !== 'N/A'
    );
  }

  shouldShowTicketTypeColumn(): boolean {
    return this.modalEventPricing.some(event =>
      event.ticketType && event.ticketType.trim() !== 'N/A'
    );
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();

    if (this.authSubscription) {
      this.authSubscription.unsubscribe();
    }
  }
}
