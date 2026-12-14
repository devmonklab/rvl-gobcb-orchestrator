import { Component, EventEmitter, Inject, Input, Optional, Output, HostListener, ChangeDetectorRef } from '@angular/core';
import { MAT_BOTTOM_SHEET_DATA, MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { provideNativeDateAdapter } from '@angular/material/core';

@Component({
  selector: 'app-filter-events',
  standalone: false,
  providers: [provideNativeDateAdapter()],
  templateUrl: './filter-events.component.html',
  styleUrl: './filter-events.component.scss'
})
export class FilterEventsComponent {
  @Input() teams: string[] = [];
  @Input() venues: string[] = [];
  @Output() applyFilters = new EventEmitter<any>();
  @Output() close = new EventEmitter<void>();

  searchQuery = '';
  selectedTeams: string[] = [];
  selectedDate: Date | null = null;
  selectedVenue: string[] = [];
  sortOption: string = '';
  selectedVenues: string[] = [];
  isMobileView: boolean = false;
  
  private isDragging = false;
  private startY = 0;
  private currentY = 0;
  private dragThreshold = 100;
  private velocityThreshold = 0.5;
  private lastMoveTime = 0;
  private lastMoveY = 0;

 constructor(
    @Optional() @Inject(MAT_BOTTOM_SHEET_DATA) public data: any,
    @Optional() private bottomSheetRef: MatBottomSheetRef<FilterEventsComponent>,
    private readonly cdr: ChangeDetectorRef
  ) {
    if (data) {
      this.teams = data.teams || this.teams;
      this.venues = data.venues || this.venues;
      this.searchQuery = data.searchQuery || '';
      this.selectedTeams = data.selectedTeams || [];
      this.selectedDate = data.selectedDate || null;
      this.selectedVenues = data.selectedVenues || '';
      this.sortOption = data.sortOption || '';
    }
    this.checkMobileView();
  }

   ngOnInit() {
    this.cdr.detectChanges();
  }

  @HostListener('window:resize', ['$event'])
  onResize(event: any) {
    this.checkMobileView();
  }

  private checkMobileView() {
    this.isMobileView = window.innerWidth <= 1024;
  }

  onTeamToggle(team: string, checked: boolean) {
    if (checked) {
      this.selectedTeams = [...this.selectedTeams, team];
    } else {
      this.selectedTeams = this.selectedTeams.filter(t => t !== team);
    }
    this.emitFilters();
  }

  onVenueToggle(venue: string, checked: boolean) {
    if (checked) {
      this.selectedVenues = [...this.selectedVenues, venue];
    } else {
      this.selectedVenues = this.selectedVenues.filter(v => v !== venue);
    }
    this.emitFilters();
  }

  onDateChange(date: Date | null) {
    this.selectedDate = date;
    this.emitFilters();
  }

  onSearchChange(query: string) {
    this.searchQuery = query;
    this.emitFilters();
  }

  onCalendarDateClick(date: Date) {
    if (
      this.selectedDate &&
      date &&
      this.selectedDate.getFullYear() === date.getFullYear() &&
      this.selectedDate.getMonth() === date.getMonth() &&
      this.selectedDate.getDate() === date.getDate()
    ) {
      this.selectedDate = null;
    } else {
      this.selectedDate = date;
    }
    this.emitFilters();
  }

   emitFilters() {
    this.applyFilters.emit({
      searchQuery: this.searchQuery,
      selectedTeams: this.selectedTeams,
      selectedDate: this.selectedDate,
      selectedVenues: this.selectedVenues,
      sortOption: this.sortOption
    });
  }

  onApply() {
    const filters = {
      searchQuery: this.searchQuery,
      selectedTeams: this.selectedTeams,
      selectedDate: this.selectedDate,
      selectedVenues: this.selectedVenues,
      sortOption: this.sortOption
    };
    this.applyFilters.emit(filters);
    if (this.bottomSheetRef) {
      this.bottomSheetRef.dismiss(filters);
    }
    this.close.emit();
  }

  onClear() {
    this.searchQuery = '';
    this.selectedTeams = [];
    this.selectedDate = null;
    this.selectedVenues = [];
    this.sortOption = '';
    this.emitFilters();
  }

  onClose() {
    if (this.bottomSheetRef) {
      this.bottomSheetRef.dismiss();
    }
    this.close.emit();
  }

  onTouchStart(event: TouchEvent) {
    if (!this.isMobileView) return;
    
    const touch = event.touches[0];
    const target = event.target as HTMLElement;
    
    const isDragHandle = target.closest('[style*="cursor: grab"]') || 
                         target.closest('span[style*="font-size: 12px"]') || // drag hint text
                         target.closest('[style*="background-color: #d1d5db"]'); // drag bar
    
    const container = event.currentTarget as HTMLElement;
    const contentArea = container?.querySelector('[style*="overflow-y: auto"]') as HTMLElement;
    const isContentScrolledToTop = contentArea ? contentArea.scrollTop === 0 : true;
    
    const isCalendarElement = target.closest('mat-calendar') || 
                             target.closest('.mat-calendar') ||
                             target.closest('[class*="mat-calendar"]') ||
                             target.tagName === 'TD' ||
                             target.closest('td');
    
    const isInteractiveElement = target.closest('mat-checkbox, button, input, .mat-icon-button') || isCalendarElement;
    
    if (isDragHandle || (isContentScrolledToTop && !isInteractiveElement)) {
      this.startY = touch.clientY;
      this.currentY = touch.clientY;
      this.isDragging = true;
      this.lastMoveTime = Date.now();
      this.lastMoveY = touch.clientY;
      
      container.style.transition = 'none';
      container.style.willChange = 'transform';
      
      if (isDragHandle) {
        event.preventDefault();
        document.body.style.touchAction = 'none';
        document.body.style.overscrollBehavior = 'contain';
      }
    }
  }

  onTouchMove(event: TouchEvent) {
    if (!this.isDragging || !this.isMobileView) return;
    
    const touch = event.touches[0];
    this.currentY = touch.clientY;
    const deltaY = this.currentY - this.startY;
    
    if (deltaY > 0) {
      const translateY = Math.min(deltaY, window.innerHeight);
      
      const bottomSheetContainer = document.querySelector('.mat-bottom-sheet-container') as HTMLElement;
      if (bottomSheetContainer) {
        bottomSheetContainer.style.transform = `translateY(${translateY}px)`;
        bottomSheetContainer.style.transition = 'none';
        
        const opacity = Math.max(0.3, 1 - (translateY / window.innerHeight) * 0.7);
        bottomSheetContainer.style.opacity = opacity.toString();
      }
      
      const backdrop = document.querySelector('.cdk-overlay-backdrop') as HTMLElement;
      if (backdrop) {
        const backdropOpacity = Math.max(0, 1 - (translateY / window.innerHeight) * 1.5);
        backdrop.style.opacity = backdropOpacity.toString();
        backdrop.style.transition = 'none';
      }
      
      const now = Date.now();
      if (now - this.lastMoveTime > 16) {
        this.lastMoveTime = now;
        this.lastMoveY = this.currentY;
      }
    }
    
    if (deltaY > 10) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  onTouchEnd(event: TouchEvent) {
    if (!this.isDragging || !this.isMobileView) return;
    
    const deltaY = this.currentY - this.startY;
    
    const timeDiff = Date.now() - this.lastMoveTime;
    const velocity = timeDiff > 0 ? (this.currentY - this.lastMoveY) / timeDiff : 0;
    
    const shouldClose = deltaY > this.dragThreshold || velocity > this.velocityThreshold;
    
    document.body.style.touchAction = '';
    document.body.style.overscrollBehavior = '';
    
    const bottomSheetContainer = document.querySelector('.mat-bottom-sheet-container') as HTMLElement;
    const backdrop = document.querySelector('.cdk-overlay-backdrop') as HTMLElement;
    
    if (shouldClose) {
      if (bottomSheetContainer) {
        bottomSheetContainer.style.transition = 'transform 0.3s cubic-bezier(0.25, 0.8, 0.25, 1), opacity 0.3s ease-out';
        bottomSheetContainer.style.transform = `translateY(100vh)`;
        bottomSheetContainer.style.opacity = '0';
      }
      
      if (backdrop) {
        backdrop.style.transition = 'opacity 0.3s ease-out';
        backdrop.style.opacity = '0';
      }
      
      setTimeout(() => {
        this.onClose();
      }, 300);
    } else {
      if (bottomSheetContainer) {
        bottomSheetContainer.style.transition = 'transform 0.3s cubic-bezier(0.25, 0.8, 0.25, 1), opacity 0.3s ease-out';
        bottomSheetContainer.style.transform = 'translateY(0)';
        bottomSheetContainer.style.opacity = '1';
      }
      
      if (backdrop) {
        backdrop.style.transition = 'opacity 0.3s ease-out';
        backdrop.style.opacity = '1';
      }
      
      setTimeout(() => {
        if (bottomSheetContainer) {
          bottomSheetContainer.style.transform = '';
          bottomSheetContainer.style.transition = '';
          bottomSheetContainer.style.opacity = '';
        }
        
        if (backdrop) {
          backdrop.style.transition = '';
          backdrop.style.opacity = '';
        }
      }, 300);
    }
    
    this.isDragging = false;
    
    const totalDrag = Math.abs(this.currentY - this.startY);
    if (totalDrag > 5) {
      event.preventDefault();
    }
  }

  onScroll(event: Event) {
    const container = event.target as HTMLElement;
    const scrollTop = container.scrollTop;
    
    if (scrollTop <= 0 && event.type === 'scroll') {
      container.scrollTop = 0;
      event.preventDefault();
    }
  }
  
}