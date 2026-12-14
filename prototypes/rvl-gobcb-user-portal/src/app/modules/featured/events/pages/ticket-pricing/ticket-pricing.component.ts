import { ChangeDetectorRef, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { filter, Subscription } from 'rxjs';
import { EventPricing, ProgramPricing } from '@modules/core/interfaces/Ticket-Pricing/ticket-pricing';
import { EventStoreService } from '@modules/core/modules/events/store/event-store.service';
import { MatTableDataSource } from '@angular/material/table';


@Component({
  selector: 'app-ticket-pricing',
  standalone: false,
  templateUrl: './ticket-pricing.component.html',
  styleUrl: './ticket-pricing.component.scss'
})
export class TicketPricingComponent implements OnInit, OnDestroy {
  programs: ProgramPricing[] = [];
  selectedProgram: ProgramPricing | null = null;
  displayedEvents: EventPricing[] = [];
  dataSource = new MatTableDataSource<EventPricing>([]);
  loading = false;
  error: string | null = null;
  dropdownOpen = false;

  private sub = new Subscription();
  private readonly eventStoreService: EventStoreService = inject(EventStoreService);
  private readonly route: ActivatedRoute = inject(ActivatedRoute);
  private readonly cdr: ChangeDetectorRef = inject(ChangeDetectorRef);

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('click', this.closeDropdownOnClickOutside);
    }
  }

  ngOnInit(): void {
    this.eventStoreService.loadProgramPricing();

    this.sub.add(
      this.eventStoreService.getProgramPricingLoading().subscribe(loading => {
        this.loading = loading;
        this.cdr.detectChanges();
      })
    );

    this.sub.add(
      this.eventStoreService.getProgramPricing().pipe(
        filter(resp => resp && resp.length > 0)
      ).subscribe({
        next: (resp) => {

          try {
            this.programs = [...resp].sort((a, b) => a.programId - b.programId);

            const programIdParam = this.route.snapshot.queryParamMap.get('programId');

            if (programIdParam) {
              const program = this.programs.find(p => p.programId.toString() === programIdParam);
              if (program) {
                this.selectProgram(program);
              } else if (this.programs.length > 0) {
                this.selectProgram(this.programs[0]);
              }
            } else if (this.programs.length > 0) {
              this.selectProgram(this.programs[0]);
            }

            this.cdr.detectChanges();
          } catch (error) {
          }
        },
        error: (err) => {
        }
      })
    );

    // Subscribe to error state
    this.sub.add(
      this.eventStoreService.getProgramPricingError().subscribe(err => {
        if (err) {
          this.error = 'Failed to load ticket pricing.';
          this.cdr.detectChanges();
        }
      })
    );
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
    if (typeof document !== 'undefined') {
      document.removeEventListener('click', this.closeDropdownOnClickOutside);
    }
  }

  selectProgram(program: ProgramPricing): void {
    this.selectedProgram = program;
    const uniqueEvents = this.getUniqueEvents(program.events);
    this.displayedEvents = uniqueEvents;
    this.dataSource.data = uniqueEvents;
  }

  private getUniqueEvents(events: EventPricing[]): EventPricing[] {
    const seen = new Map<string, boolean>();
    return events.filter(event => {
      const key = `${event.eventId}-${event.galleryName}-${event.price}`;
      if (seen.has(key)) {
        return false;
      }
      seen.set(key, true);
      return true;
    });
  }

  get displayedColumns(): string[] {
    const columns = ['eventName', 'venueName'];
    if (this.shouldShowGalleryColumn()) {
      columns.push('galleryName');
    }
    if (this.shouldShowTicketTypeColumn()) {
      columns.push('ticketType');
    }
    columns.push('price');
    return columns;
  }

  toggleDropdown(): void {
    this.dropdownOpen = !this.dropdownOpen;
  }

  selectProgramFromDropdown(program: ProgramPricing): void {
    this.selectProgram(program);
    this.dropdownOpen = false;
  }

  private closeDropdownOnClickOutside = (event: Event): void => {
    const target = event.target as HTMLElement;
    if (!target.closest('.relative')) {
      this.dropdownOpen = false;
    }
  };

  trackByEventId(_: number, event: EventPricing) {
    return event.eventId;
  }

  trackByProgramId(_: number, program: ProgramPricing) {
    return program.programId;
  }

  shouldShowGalleryColumn(): boolean {
    return this.displayedEvents.some(event =>
      event.galleryName && event.galleryName.trim() !== 'N/A'
    );
  }

  shouldShowTicketTypeColumn(): boolean {
    return this.displayedEvents.some(event =>
      event.ticketType && event.ticketType.trim() !== 'N/A'
    );
  }

  getEventNameRowspan(index: number): number {
    if (index === 0 || this.displayedEvents[index].eventName !== this.displayedEvents[index - 1].eventName) {
      let count = 1;
      for (let i = index + 1; i < this.displayedEvents.length; i++) {
        if (this.displayedEvents[i].eventName === this.displayedEvents[index].eventName) {
          count++;
        } else {
          break;
        }
      }
      return count;
    }
    return 0;
  }

  getVenueNameRowspan(index: number): number {
    const currentEvent = this.displayedEvents[index];
    if (index === 0 ||
        this.displayedEvents[index - 1].eventName !== currentEvent.eventName ||
        this.displayedEvents[index - 1].venueName !== currentEvent.venueName) {

      let count = 1;
      for (let i = index + 1; i < this.displayedEvents.length; i++) {
        if (this.displayedEvents[i].eventName === currentEvent.eventName &&
            this.displayedEvents[i].venueName === currentEvent.venueName) {
          count++;
        } else {
          break;
        }
      }
      return count;
    }
    return 0; // This row should not display the venue name cell
  }

  /**
   * Check if event name cell should be displayed
   */
  shouldShowEventName(index: number): boolean {
    return this.getEventNameRowspan(index) > 0;
  }

  /**
   * Check if venue name cell should be displayed
   */
  shouldShowVenueName(index: number): boolean {
    return this.getVenueNameRowspan(index) > 0;
  }
}