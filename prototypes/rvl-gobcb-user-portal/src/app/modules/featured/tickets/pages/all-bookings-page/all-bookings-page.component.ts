import {
  Component,
  OnInit,
  ViewChild,
  AfterViewInit,
  inject,
} from '@angular/core';
import { MatPaginator, MatPaginatorIntl } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { Router } from '@angular/router';
import { BookingApiService } from '@modules/core/services/api/booking-api.service';
import { Booking, BookingTable } from '../../models/booking';
import { IssueDetails } from '../../../Issues/models/issue-details';
import { BookingStatus, SortType } from '@modules/core/enums/Enums';
import { LanguageService } from '@modules/shared/services/language.service';
import { TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-all-bookings-page',
  templateUrl: './all-bookings-page.component.html',
  styleUrls: ['./all-bookings-page.component.scss'],
  standalone: false,
})
export class AllBookingsPageComponent implements OnInit, AfterViewInit {
  upcomingEvents: MatTableDataSource<BookingTable> =
    new MatTableDataSource<BookingTable>();
  allEvents: MatTableDataSource<BookingTable> =
    new MatTableDataSource<BookingTable>();

  displayedColumns: string[] = [
    'eventName',
    'eventDate',
    'bookingId',
    'bookingDate',
    'status',
    'quantity',
    'action',
  ];
  visible = false;
  bookingStatus = BookingStatus;
  sortType = SortType;
  hasOneIdUsers = false;

  get currentLang(): string {
    return this.languageService.getCurrentLanguage();
  }

  @ViewChild('allEventsPaginator') allEventsPaginator!: MatPaginator;
  @ViewChild('upcomingEventsPaginator') upcomingEventsPaginator!: MatPaginator;
  @ViewChild('allEventsSort') allEventsSort!: MatSort;
  @ViewChild('upcomingEventsSort') upcomingEventsSort!: MatSort;

  private readonly bookingApiService: BookingApiService =
    inject(BookingApiService);
  private readonly router: Router = inject(Router);
  private readonly languageService = inject(LanguageService);
  private readonly translate = inject(TranslateService);
  private readonly paginatorIntl = inject(MatPaginatorIntl);
  issueDetails: IssueDetails;

  constructor() {
    // Delay configuration to ensure translations are loaded
    setTimeout(() => {
      this.configurePaginatorIntl();
    }, 100);

    this.translate.onLangChange.subscribe(() => {
      this.configurePaginatorIntl();
    });
  }

  configurePaginatorIntl() {
    const itemsPerPage = this.translate.instant('PAGINATOR.ITEMS_PER_PAGE');
    const nextPage = this.translate.instant('PAGINATOR.NEXT_PAGE');
    const previousPage = this.translate.instant('PAGINATOR.PREVIOUS_PAGE');
    const ofLabel = this.translate.instant('PAGINATOR.OF_LABEL');
    const currentLang = this.translate.currentLang || this.translate.defaultLang;

    this.paginatorIntl.itemsPerPageLabel = itemsPerPage;
    this.paginatorIntl.nextPageLabel = nextPage;
    this.paginatorIntl.previousPageLabel = previousPage;

    this.paginatorIntl.getRangeLabel = (page: number, pageSize: number, length: number) => {
      if (length === 0 || pageSize === 0) {
        return currentLang === 'bn' ? `০ ${ofLabel} ${length}` : `0 ${ofLabel} ${length}`;
      }
      const startIndex = page * pageSize;
      const endIndex = startIndex < length ? Math.min(startIndex + pageSize, length) : startIndex + pageSize;

      // Bengali format: "50 এর মধ্যে 1-5"
      // English format: "1 - 5 of 50"
      if (currentLang === 'bn') {
        return `${length} এর মধ্যে ${startIndex + 1}-${endIndex}`;
      } else {
        return `${startIndex + 1} - ${endIndex} ${ofLabel} ${length}`;
      }
    };

    this.paginatorIntl.changes.next();
  }

  ngOnInit(): void {
    this.bookingApiService
      .getAllbookings(0, 50, this.sortType.Descending)
      .subscribe((res) => {
        const items: BookingTable[] = (res.items as Booking[]).map(
          (item: Booking) => ({
            id: item.publicId || '',
            eventName: item.eventName || '',
            eventDate: item.eventStartDateTime || '',
            bookingId: item.orderNumber || '',
            bookingDate: item.createdAt || '',
            status: item.status || '',
            quantity: item.numberOfSeats || 0,
            eventEndDate: item.eventEndDateTime || '',
            oneIdSync: item.oneIdSync || false,
            oneIdUserId: item.oneIdUserId || undefined,
          })
        );

        this.hasOneIdUsers = items.some((item) => !!item.oneIdUserId);
        if (this.hasOneIdUsers && !this.displayedColumns.includes('syncStatus')) {
          const actionIndex = this.displayedColumns.indexOf('action');
          this.displayedColumns.splice(actionIndex, 0, 'syncStatus');
        }

        this.upcomingEvents.data = items.filter(
          (item) => new Date(item.eventEndDate) > new Date()
        );
        this.allEvents.data = items;
        this.visible = true;
        setTimeout(() => {
          this.attachPaginatorAndSort();
        }, 601);
      });
  }
  attachPaginatorAndSort() {
    if (this.upcomingEventsPaginator && this.upcomingEventsSort) {
      // Configure sorting for upcomingEvents (Ascending by bookingDate)
      this.upcomingEvents.paginator = this.upcomingEventsPaginator;
      this.upcomingEvents.sort = this.upcomingEventsSort;
      this.upcomingEvents.sort.active = 'bookingDate';
      this.upcomingEvents.sort.direction = 'desc';
      this.upcomingEvents.data = [...this.upcomingEvents.data]; // Trigger re-render with sorting
    }

    if (this.allEventsPaginator && this.allEventsSort) {
      // Configure sorting for allEvents (Descending by bookingDate)
      this.allEvents.paginator = this.allEventsPaginator;
      this.allEvents.sort = this.allEventsSort;
      this.allEvents.sort.active = 'bookingDate';
      this.allEvents.sort.direction = 'desc';
      this.allEvents.data = [...this.allEvents.data]; // Trigger re-render with sorting
    }
  }

  // ngAfterViewInit() {
  //   this.upcomingEvents.paginator = this.upcomingEventsPaginator;
  //   this.upcomingEvents.sort = this.upcomingEventsSort;

  //   this.allEvents.paginator = this.allEventsPaginator;
  //   this.allEvents.sort = this.allEventsSort;
  // }
  ngAfterViewInit() {
    this.attachPaginatorAndSort();
  }

  viewDetails(element: any) {
    const currentLang = this.languageService.getCurrentLanguage();
    this.router.navigate(['/', currentLang, 'tickets', 'ticket-details', element.id]);
  }

  onPaymentInvoice(element: any) {
    const currentLang = this.languageService.getCurrentLanguage();
    this.router.navigate(['/', currentLang, 'tickets', 'payment-invoice', element.id]);
  }  

  reportIssue(element: any) {
    this.router.navigate([`/issues/issue/${element.publicOrderId}`]);
  }

  showInvoiceButton(element: any): boolean {
    return element.status === this.bookingStatus.Paid || element.status === this.bookingStatus.Requested ||  element.status === this.bookingStatus.Generated;
  }
  

  getStatusColor(status: string): string {
    switch (status) {
      case 'Paid':
        return 'bg-[#2E90FA29] font-inter font-bold text-blue-800 px-3 py-1 rounded-lg min-w-[120px] text-center'; // Light blue for Paid
      case 'Pending':
        return 'bg-[#FDA71229] font-inter font-bold text-orange-700 px-3 py-1 rounded-lg min-w-[120px] text-center'; // Light orange for Pending
      case 'Cancelled':
        return 'bg-[#F0443829] font-inter font-bold text-red-800 px-3 py-1 rounded-lg min-w-[120px] text-center'; // Light red for Cancelled
      case 'Requested':
        return 'bg-[#919EAB29] font-inter font-bold text-gray-700 px-3 py-1 rounded-lg min-w-[120px] text-center'; // Light gray for Requested
      case 'Generated':
        return 'bg-[#12B76A29] font-inter font-bold text-green-800 px-3 py-1 rounded-lg min-w-[120px] text-center'; // Light green for Generated
      default:
        return 'bg-gray-300 text-gray-700 px-3 py-1 rounded-lg min-w-[120px] text-center'; // Default gray
    }
  }

  toReportIssue(element: any) {
    this.fetchBookingData(element);
  }

  fetchBookingData(element: any) {
    const currentLang = this.languageService.getCurrentLanguage();
    this.bookingApiService.getUserDetailbyBookingId(element.id).subscribe({
      next: (res) => {
        if (res) {
          this.issueDetails = res;
          if (!this.issueDetails) {
            this.router.navigate(['/', currentLang, 'issues', 'issue', element.id]);
          }
          else
          {
            this.router.navigate(['/', currentLang, 'issues', 'issue-details', element.id]);
          }
        }
      },
      error: (err) => {
        if (
          err.error.title == 'User issue not found' &&
          err.error.status == 400
        ) {
          this.router.navigate(['/', currentLang, 'issues', 'issue', element.id]);
        }
      },
    });
  }

  getSyncStatus(element: BookingTable): string {
    if (!element.oneIdUserId) return '';
    return element.oneIdSync ? 'Synced' : 'Not Synced';
  }

  getSyncStatusColor(element: BookingTable): string {
    if (!element.oneIdUserId) return '';
    return element.oneIdSync
      ? 'bg-[#12B76A29] font-inter font-bold text-green-800 px-3 py-1 rounded-lg text-center'
      : 'bg-[#FDA71229] font-inter font-bold text-orange-700 px-3 py-1 rounded-lg text-center';
  }

  ngOnDestroy() {
    // Clean up subscriptions if necessary
  }
}
