import {
  Component,
  EventEmitter,
  inject,
  Input,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
} from '@angular/core';
import { Subject, takeUntil } from 'rxjs';
import { NavigationEnd, Router } from '@angular/router';
import { HEADER_ANIMATIONS } from '../../constants/header-animations';
import { UserProfile } from '@modules/core/models/user-profile';
import { LogoutModalComponent } from '../logout-modal/logout-modal.component';
import { MatDialog } from '@angular/material/dialog';
import { IdentityStoreService } from '@modules/core/modules/identity/store/identity-store.service';
import { AnalyticsService } from '@modules/shared/services/analytics.service';
import { EventApiService } from '@modules/core/services/api/event-api.service';
import { Program } from '@modules/featured/tickets/models/program.model';
import { ProgramSelectionService } from '@modules/core/services/api/program-selection.service';
import { CommonStoreService } from '@modules/core/modules/common/store/common-store.service';
import { LanguageService } from '@modules/shared/services/language.service';

@Component({
  selector: 'app-toolbar',
  templateUrl: './toolbar.component.html',
  styleUrls: ['./toolbar.component.scss'],
  animations: HEADER_ANIMATIONS,
  standalone: false,
})
export class ToolbarComponent implements OnInit, OnDestroy {
  isModalOpen = false;
  @Input() isMobile: boolean;
  @Input() isAuthenticated: boolean;
  @Input() scrolled: boolean;
  @Input() currentUrl: string;
  @Output() preventScrolling: EventEmitter<boolean> = new EventEmitter<boolean>();
  @Output() signOut: EventEmitter<void> = new EventEmitter<void>();
  @Output() programChanged = new EventEmitter<string>();

  isActiveMenu: boolean = false;
  isOpaqueBackground: boolean = false;
  toolbarTextColor: string = 'text-dark';
  dropdownOpen: boolean = false;
  programs: Program[] = [];
  programSearch = '';
  selectedProgramId: string = '';
  selectedProgramName: string = '';
  selectedProgramLogo: string = '';
  brandImageUrl: string | undefined = undefined;
  @Input() userProfile: UserProfile;
  private readonly matDialog: MatDialog = inject(MatDialog);

  private destroy$: Subject<any> = new Subject<any>();
  isUserDropdownOpen = false;
  mobileDropdownOpen: boolean = false;
  private previousUrl: string = '';

  // Language related properties
  languageDropdownOpen: boolean = false;
  availableLanguages: any[] = [];
  selectedLanguage: string = 'en';

  get currentLang(): string {
    return this.languageService.getCurrentLanguage();
  }


  private readonly router: Router = inject(Router);
  private readonly identity: IdentityStoreService = inject(IdentityStoreService);
  private readonly analytics: AnalyticsService = inject(AnalyticsService);
  private readonly eventApiService: EventApiService = inject(EventApiService);
  private readonly programSelectionService = inject(ProgramSelectionService);
  private readonly commonStoreService = inject(CommonStoreService);
  public readonly languageService: LanguageService = inject(LanguageService);
  
  ngOnInit(): void {
    this.eventApiService.getAllPrograms().subscribe(programs => {
      this.programs = programs;
    });

    this.commonStoreService.loadHeaderFooterData();

    this.commonStoreService.getBrandImageUrl()
      .pipe(takeUntil(this.destroy$))
      .subscribe(imageUrl => {
        this.brandImageUrl = imageUrl;
      });

    // Initialize language properties
    this.availableLanguages = this.languageService.getAvailableLanguages();
    this.selectedLanguage = this.languageService.getCurrentLanguage();


    document.addEventListener('mousedown', this.dropdownListener);
    this.previousUrl = this.router.url;

    this.router.events.subscribe(event => {
      if (event instanceof NavigationEnd) {
        this.dropdownOpen = false;
        this.languageDropdownOpen = false;
        const previousUrlIncludedEvents = this.previousUrl.includes('/events');
        const newUrlIncludesEvents = event.urlAfterRedirects.includes('/events');
        if (previousUrlIncludedEvents && !newUrlIncludesEvents) {
          this.selectedProgramId = '';
          this.selectedProgramName = '';
          this.selectedProgramLogo = '';
          this.programSelectionService.setSelectedProgramId('');
        }
        this.previousUrl = event.urlAfterRedirects;
      }
    });

    // Subscribe to language changes
    this.languageService.currentLanguage$.subscribe(lang => {
      this.selectedLanguage = lang;
    });
  }

  private dropdownListener = (event: MouseEvent) => {
    const dropdown = document.getElementById('programs-dropdown');
    const btnDesktop = document.getElementById('programs-dropdown-btn');
    const btnMobile = document.getElementById('programs-dropdown-btn-mobile');
    const languageDropdown = document.getElementById('language-dropdown');
    const languageBtnDesktop = document.getElementById('language-dropdown-btn-desktop');
    const languageBtnMobile = document.getElementById('language-dropdown-btn-mobile');

    if (
      dropdown &&
      !dropdown.contains(event.target as Node) &&
      !(btnDesktop?.contains(event.target as Node)) &&
      !(btnMobile?.contains(event.target as Node))
    ) {
      this.dropdownOpen = false;
      this.resetProgramSearchInput();
    }

    if (
      languageDropdown &&
      !languageDropdown.contains(event.target as Node) &&
      !(languageBtnDesktop?.contains(event.target as Node)) &&
      !(languageBtnMobile?.contains(event.target as Node))
    ) {
      this.languageDropdownOpen = false;
    }
  };

  toggleUserDropdown() {
    this.isUserDropdownOpen = !this.isUserDropdownOpen;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes?.['scrolled']?.currentValue !== undefined) {
      this.isOpaqueBackground =
        changes['scrolled'].currentValue ||
        Boolean(this.currentUrl === '/kart');
      this.setToolbarColor();
    }
    if (changes?.['currentUrl']?.currentValue) {
      if (this.isActiveMenu) {
        this.toggleMenu();
      }
      this.setToolbarColor();
    }
  }

  ngOnDestroy(): void {
    document.removeEventListener('mousedown', this.dropdownListener);
    this.destroy$.next(null);
    this.destroy$.complete();
  }

  public logout(): void {
    const dialogRef = this.matDialog.open(LogoutModalComponent, {
      width: '460px',
      panelClass: 'logout-modal',
      disableClose: false,
      // data: { bookingId: bookingId },
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result.result == true) {
        this.isAuthenticated = false;
        this.identity.getUserProfile().subscribe(user => {
          if(user?.user_data?.user_id)
            this.analytics.logLogout(user?.user_data?.user_id)
        })
        this.signOut.emit();

      } else {
        this.isAuthenticated = true;
      }
    });
  }

  public toggleMenu() {
    this.isActiveMenu = !this.isActiveMenu;
    this.setToolbarColor();
    if (this.isActiveMenu && this.isMobile) {
      this.preventScrolling.emit(true);
    }
    if (!this.isActiveMenu && this.isMobile) {
      this.preventScrolling.emit(false);
    }
  }

  private setToolbarColor(): void {
    this.toolbarTextColor =
      this.isActiveMenu || this.isOpaqueBackground ? 'text-dark' : 'text-white';
  }
  
  onProgramChange(id: string) {
    this.selectedProgramId = id;
    this.programSelectionService.setSelectedProgramId(id);
    this.programChanged.emit(id);
  }

  get filteredPrograms() {
    if (!this.programSearch) return [...this.programs].sort((a, b) => a.id - b.id);
    return this.programs
      .filter(p => p.name.toLowerCase().includes(this.programSearch.toLowerCase()))
      .sort((a, b) => a.id - b.id);
  }

  selectProgram(program: Program) {
    if (this.selectedProgramId === program.id.toString()) {
      // Unselect if already selected
      this.selectedProgramId = '';
      this.selectedProgramName = '';
      this.selectedProgramLogo = '';
      this.programSelectionService.setSelectedProgramId('');
      this.dropdownOpen = false;
      this.resetProgramSearchInput();
      return;
    }

    this.selectedProgramId = program.id.toString();
    this.selectedProgramName = program.name;
    this.selectedProgramLogo = program.logo;

    const currentLang = this.languageService.getCurrentLanguage();
    const isOnEventsListPage = this.router.url === `/${currentLang}/events` ||
                                this.router.url.match(new RegExp(`^/${currentLang}/events(\\?.*)?$`));

    if (!isOnEventsListPage) {
      this.programSelectionService.setSelectedProgramId(this.selectedProgramId);
      setTimeout(() => {
        this.router.navigate([`/${currentLang}`, 'events']);
      }, 0);
    } else {
      this.programSelectionService.setSelectedProgramId(this.selectedProgramId);
    }
    this.dropdownOpen = false;
    this.resetProgramSearchInput();
  }

  openSignIn(): void {
    const currentLang = this.languageService.getCurrentLanguage();
    this.router.navigate(['/', currentLang, 'auth', 'sign-in']);
  }

  toggleDropdown() {
    this.dropdownOpen = !this.dropdownOpen;
    if(!this.dropdownOpen) {
      this.resetProgramSearchInput();
    }
  }

  resetProgramSearchInput() {
    this.programSearch = '';
  }

  openModal() {
    this.isModalOpen = true;
  }

  closeModal() {
    this.isModalOpen = false;
  }

  // Language methods
  toggleLanguageDropdown() {
    this.languageDropdownOpen = !this.languageDropdownOpen;
  }

  switchLanguage(languageCode: string) {
    this.languageService.switchLanguage(languageCode);
    this.languageDropdownOpen = false;
  }

  navigateToPricing() {
    const currentLang = this.languageService.getCurrentLanguage();
    if (this.selectedProgramId) {
      this.router.navigate([`/${currentLang}`, 'ticket-pricing'], {
        queryParams: { programId: this.selectedProgramId }
      });
    } else {
      this.router.navigate([`/${currentLang}`, 'ticket-pricing']);
    }
  }
}
