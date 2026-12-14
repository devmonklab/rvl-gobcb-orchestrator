import { ChangeDetectorRef, Component, ElementRef, HostListener, inject, ViewChild } from '@angular/core';
import { provideNativeDateAdapter } from '@angular/material/core';
import { HomeEvent } from '../../models/home-event';
import { EventApiService } from '@modules/core/services/api/event-api.service';
import { ProgramSelectionService } from '@modules/core/services/api/program-selection.service';
import { Subject, takeUntil } from 'rxjs';
import { MatDrawer } from '@angular/material/sidenav';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { Router } from '@angular/router';
import { FilterEventsComponent } from '../filter-events/filter-events.component';
import { LanguageService } from '@modules/shared/services/language.service';
import { EventStoreService } from '@modules/core/modules/events/store/event-store.service';

@Component({
  selector: 'app-all-event-list-page',
  templateUrl: './all-event-list-page.component.html',
  styleUrls: ['./all-event-list-page.component.scss'],
  providers: [provideNativeDateAdapter()],
  standalone: false,
})
export class AllEventListComponent {
  @ViewChild('drawer') drawer!: MatDrawer;
  @ViewChild('drawerContent', { static: false }) drawerContent!: ElementRef;
  events: HomeEvent[] = [];
  filteredEvents: HomeEvent[] = [];
  graffitiImages: string[] = [
    'assets/icons/homepage/graffiti.png',
    'assets/icons/gallery/gl1.png',
    'assets/icons/gallery/gl2.png',
    'assets/icons/gallery/gl3.png',
    'assets/icons/gallery/gl4.png',
    'assets/icons/gallery/gl5.png',
    'assets/icons/gallery/gl6.png',
  ];
  teams: string[] = [];
  venues: string[] = [];

  // State Variables
  searchQuery = '';
  selectedTeam = '';
  selectedDate: Date | null = null;
  selectedVenue = '';
  sortOption = '';
  showFilters = false;
  selectedProgramId: string | null = null;
  isDrawerOpen = false;
  private destroy$ = new Subject<void>();
  private readonly eventApiService = inject(EventApiService);
  private readonly eventStoreService = inject(EventStoreService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly programSelectionService = inject(ProgramSelectionService);
  private readonly bottomSheet = inject(MatBottomSheet);
  private readonly router = inject(Router);
  private readonly languageService = inject(LanguageService);
  isDesktop = window.innerWidth >= 1024;
  isLoading = true;
  private currentFilters: any = {
    searchQuery: '',
    selectedTeams: [],
    selectedDate: null,
    selectedVenues: [],
    sortOption: ''
  };

  @HostListener('window:resize', ['$event'])
  onResize(event: Event) {
    this.isDesktop = window.innerWidth >= 1024;
  }

  ngOnInit() {
    this.programSelectionService.selectedProgramId$.pipe(takeUntil(this.destroy$)).subscribe(programId => {
      this.selectedProgramId = programId;
      this.isLoading = true;

      // Fetch events from API, filtered if programId is present
      this.eventApiService.getAllEvents(programId ? { programId } : undefined)
        .subscribe(events => {
          this.events = events;
          this.filteredEvents = [...events];

          // Extract unique teams and venues
          this.teams = Array.from(
            new Set(
              this.events.flatMap((event) =>
                event.segments
                  .filter((segment) => segment.segmentType === 'Sport')
                  .flatMap((segment) => [segment.team1, segment.team2])
              )
            )
          ).filter(Boolean);

          this.venues = Array.from(
            new Set(this.events.map((event) => event.venue.name))
          );

          setTimeout(() => {
            this.isLoading = false;
            this.cdr.detectChanges();
          }, 600);
        });
    });
  }

  filterEventsByProgram() {
    if (!this.selectedProgramId) {
      this.filteredEvents = [...this.events];
    } else {
      this.filteredEvents = this.events.filter(
        event => event.programId?.toString() === this.selectedProgramId
      );
    }
  }

openFilterSidebar() {
  if (this.isDesktop) {
    this.isDrawerOpen = true;
    
    const scrollY = window.scrollY;
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = '100%';
    document.body.style.overflow = 'hidden';
    
    const drawerContainer = document.querySelector('.drawer-container') as HTMLElement;
    if (drawerContainer) {
      drawerContainer.style.position = 'fixed';
      drawerContainer.style.top = '0';
      drawerContainer.style.left = '0';
      drawerContainer.style.right = '0';
      drawerContainer.style.bottom = '0';
      drawerContainer.style.zIndex = '1000';
    }
    
    this.drawer.open();
    
    this.drawer.openedStart.pipe(takeUntil(this.destroy$)).subscribe(() => {
      setTimeout(() => {
        const drawerWrapper = document.querySelector('.drawer-content-wrapper') as HTMLElement;
        if (drawerWrapper) {
          drawerWrapper.scrollTop = 0;
          drawerWrapper.style.position = 'absolute';
          drawerWrapper.style.top = '0';
          drawerWrapper.style.left = '0';
          drawerWrapper.style.right = '0';
          drawerWrapper.style.bottom = '0';
        }
        
        if (this.drawerContent?.nativeElement) {
          this.drawerContent.nativeElement.scrollTop = 0;
        }
      }, 0);
    });
    
    this.drawer.closedStart.pipe(takeUntil(this.destroy$)).subscribe(() => {
      const bodyScrollY = document.body.style.top;
      
      const drawerContainer = document.querySelector('.drawer-container') as HTMLElement;
      if (drawerContainer) {
        drawerContainer.style.position = '';
        drawerContainer.style.top = '';
        drawerContainer.style.left = '';
        drawerContainer.style.right = '';
        drawerContainer.style.bottom = '';
        drawerContainer.style.zIndex = '';
      }
      
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.width = '';
      document.body.style.overflow = '';
      window.scrollTo(0, parseInt(bodyScrollY || '0') * -1);
      this.isDrawerOpen = false;
    });
  } else {
    this.openMobileFilter();
  }
}

  private unlockBodyScroll() {
    document.body.style.overflow = '';
    document.body.style.position = '';
    document.body.style.width = '';
  }

  private openMobileFilter() {
    document.body.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.width = '100%';
    document.body.style.top = `-${window.scrollY}px`;

    const bottomSheetRef = this.bottomSheet.open(FilterEventsComponent, {
      hasBackdrop: true,
      disableClose: false,
      restoreFocus: false,
      data: {
        teams: this.teams,
        venues: this.venues,
        searchQuery: this.currentFilters.searchQuery,
        selectedTeams: this.currentFilters.selectedTeams,
        selectedDate: this.currentFilters.selectedDate,
        selectedVenues: this.currentFilters.selectedVenues,
        sortOption: this.currentFilters.sortOption,
      }
    });
    
    bottomSheetRef.afterOpened().subscribe(() => {
      const containerElement = document.querySelector('.mat-bottom-sheet-container') as HTMLElement;
      if (containerElement) {
        containerElement.style.padding = '0';
        containerElement.style.borderRadius = '16px 16px 0 0';
        containerElement.style.maxHeight = '90vh';
        containerElement.style.overflow = 'hidden';
        containerElement.style.overscrollBehavior = 'contain';
        containerElement.style.touchAction = 'pan-y';
        containerElement.style.transform = 'translateZ(0)';
        containerElement.style.willChange = 'transform';
      }
    });
    bottomSheetRef.instance.applyFilters.subscribe((filters) => {
      this.applyFilters(filters);
    });
    bottomSheetRef.afterDismissed().subscribe((filters) => {
      if (filters) this.applyFilters(filters);
      
      const scrollY = document.body.style.top;
      document.body.style.overflow = '';
      document.body.style.position = '';
      document.body.style.width = '';
      document.body.style.top = '';
      
      if (scrollY) {
        window.scrollTo(0, parseInt(scrollY || '0') * -1);
      }
    });
  }

  closeDrawer() {
    if (this.drawer) {
      this.drawer.close();
    }
        const drawerContainer = document.querySelector('.drawer-container') as HTMLElement;
    if (drawerContainer) {
      drawerContainer.style.position = '';
      drawerContainer.style.top = '';
      drawerContainer.style.left = '';
      drawerContainer.style.right = '';
      drawerContainer.style.bottom = '';
      drawerContainer.style.zIndex = '';
    }
    
    this.unlockBodyScroll();
    this.isDrawerOpen = false;
  }

  applyFilters(filters: any) {
    this.currentFilters = { ...filters };   
    const query = (filters.searchQuery || '').trim().toLowerCase();

    this.filteredEvents = this.events.filter((event) => {
      const matchesSearch = !query || event.eventName.toLowerCase().includes(query);
      const matchesTeams =
        !filters.selectedTeams?.length ||
        event.segments.some(
          (segment) =>
            segment.segmentType === 'Sport' &&
            (filters.selectedTeams.includes(segment.team1) ||
              filters.selectedTeams.includes(segment.team2))
        );

      const matchesDate =
        !filters.selectedDate ||
        (event.eventStartDateTime &&
          new Date(event.eventStartDateTime).toDateString() ===
          new Date(filters.selectedDate).toDateString());

      const matchesVenues =
        !filters.selectedVenues?.length ||
        filters.selectedVenues.includes(event.venue.name);

      return matchesSearch && matchesTeams && matchesDate && matchesVenues;
    });
    if (!this.hasActiveFilters()) {
      this.filteredEvents = [...this.events];
    }
    this.sortEvents(filters.sortOption);
  }

  hasActiveFilters(): boolean {
    return !!(
      this.currentFilters.selectedDate ||
      this.currentFilters.selectedTeams?.length > 0 ||
      this.currentFilters.selectedVenues?.length > 0 ||
      this.currentFilters.searchQuery?.trim()
    );
  }

  clearAllFilters(): void {
    this.currentFilters = {
      searchQuery: '',
      selectedTeams: [],
      selectedDate: null,
      selectedVenues: [],
      sortOption: ''
    };
    
    this.searchQuery = '';
    this.selectedTeam = '';
    this.selectedDate = null;
    this.selectedVenue = '';
    this.sortOption = '';
    
    this.filteredEvents = [...this.events];
  }

  getActiveFiltersCount(): number {
    let count = 0;
    if (this.currentFilters.searchQuery?.trim()) count++;
    if (this.currentFilters.selectedTeams?.length > 0) count+=this.currentFilters.selectedTeams.length;
    if (this.currentFilters.selectedDate) count++;
    if (this.currentFilters.selectedVenues?.length > 0) count+= this.currentFilters.selectedVenues.length;
    return count;
  }

  sortEvents(sortOption: string) {
    const sortingFunctions: {
      [key: string]: (a: HomeEvent, b: HomeEvent) => number;
    } = {
      title: (a, b) => a.eventName.localeCompare(b.eventName),
      date: (a, b) =>
        new Date(a.eventStartDateTime).getTime() -
        new Date(b.eventStartDateTime).getTime(),
      team: (a, b) => {
        const teamA = this.getFirstTeamName(a).toLowerCase();
        const teamB = this.getFirstTeamName(b).toLowerCase();
        if (!teamA && !teamB) return 0;
        if (!teamA) return 1;
        if (!teamB) return -1;
        return teamA.localeCompare(teamB);
      },
      venue: (a, b) => a.venue.name.localeCompare(b.venue.name),
    };

    const sortFunction = sortingFunctions[sortOption] || (() => 0);
    this.filteredEvents.sort(sortFunction);
  }

  private getFirstTeamName(event: HomeEvent): string {
    const sportSegment = event.segments.find(
      (segment) => segment.segmentType === 'Sport'
    );
    return sportSegment?.team1 || sportSegment?.team2 || '';
  }

  openPricing(): void {
    const currentLang = this.languageService.getCurrentLanguage();

    if (!this.selectedProgramId) {
      this.router.navigate(['/', currentLang, 'ticket-pricing']);
    } else {
      // Navigate to pricing page with program query parameter
      this.router.navigate(['/', currentLang, 'ticket-pricing'], {
        queryParams: { programId: this.selectedProgramId }
      });
    }
  }

  trackByEventIndex(index: number): number {
    return index;
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.unlockBodyScroll();
  }

}
