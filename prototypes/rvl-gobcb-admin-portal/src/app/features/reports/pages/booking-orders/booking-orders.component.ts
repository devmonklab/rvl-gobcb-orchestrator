import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EventService } from '../../../events/services/event.service';
import { BookingOrdersService } from '../../services/booking-orders.service';
import { ConfirmationService, LazyLoadMeta, MessageService } from 'primeng/api';
import { QueryModel } from '../../../../shared/models/query.model';
import { throttleTime } from 'rxjs';
import { ReportService } from '../../services/report.service';
import { ProgramService } from '../../../../core/services/program.service';

@Component({
  selector: 'app-booking-orders',
  standalone: false,
  templateUrl: './booking-orders.component.html',
  styleUrl: './booking-orders.component.scss'
})
export class BookingOrdersComponent {
  private readonly destroyRef = inject(DestroyRef);
  totalSize: number = 0;
    queryModel: QueryModel = new QueryModel(0, 10);
    events: any[] = [];
    bookingOrderList: any = [];
    filteredEvents: any[] = [];
    filteredStatuses: any[] = [];
    selectedEvent: any = '';
    selectedStatus: string = '';
    uniqueEvents: any[] = [];
    uniqueStatuses: string[] = ['All', 'Pending', 'Failed', 'Paid', 'Cancelled', 'Requested', 'Generated'];
    filterText: string = '';
    filteredSuggestions: any[] = [];
    orderNumber: string = '';
    selectedProgramId: number = 0;
    bookingDetails: any;
    dialogVisible: boolean = false;
    paymentInfo: any;
    bookingSummary: any;
    isEventSelected: boolean = true;
    autoCompletevalid = false;
    statusColors: { [key: string]: { background: string, color: string } } = {
      'Pending': { background: '#D1D5DB', color: '#6B7280' },
      'Failed': { background: '#FCD8D8', color: '#9B2C2C' },
      'Paid': { background: '#9AE3A2', color: '#2F855A' },
      'Cancelled': { background: '#FCD38B', color: '#9C5F24' },
      'Requested': { background: '#B9D6F9', color: '#2C5282' },
      'Generated': { background: '#D6A9F4', color: '#5A3F9E' }
    };


    constructor(
      private readonly bookingOrdersService: BookingOrdersService,
      private readonly eventService: EventService,
      private readonly reportService: ReportService,
      private readonly messageService: MessageService,
      private readonly confirmationService: ConfirmationService,
      private readonly programService: ProgramService
    ) { }

    ngOnInit() {
      this.programService.programId$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(id => {
        this.selectedProgramId = id;
      });
    }

    applyFilters(event: LazyLoadMeta | null) {

      if (!this.selectedEvent?.eventId && event == null)
        {
          this.autoCompletevalid = true;
          this.messageService.add({
            severity: 'error',
            summary: 'Event Required',
            detail: 'Please select a valid event from suggestions'
          });
          return;
        }
      else if(!this.selectedEvent?.eventId) {
        return;
      }

      this.autoCompletevalid = false;

      this.bookingOrdersService.getData(
        this.selectedEvent.eventId,
        event?.first ? Math.floor(event.first / 20) : undefined,
        this.selectedStatus,
        this.orderNumber?.trim(),
        event?.sortOrder ?? 1
      )
        .subscribe({
          next: (res: any) => {
            this.bookingOrderList = res.items;
            this.totalSize = res.totalCount;

            if (this.bookingOrderList.length == 0) {
              if (this.orderNumber?.trim()) {
                this.messageService.add({
                  severity: 'info',
                  summary: 'No Data Found',
                  detail: `No data found for order number: ${this.orderNumber}`,
                });
              } else {
                this.messageService.add({
                  severity: 'info',
                  summary: 'No Data Found',
                  detail: 'Please check and try again.',
                });
              }
            } else {
              this.bookingMetrics();
            }
          },
          error: (err) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.error?.title || 'Failed.',
            });
          }
        });

    }

    onGlobalFilter(event: any) {
      let query = event.query.toLowerCase();
      this.filteredSuggestions = this.events.filter(event =>
        event.name.toLowerCase().includes(query)
      );
    }

    onEventSelect() {
      this.selectedStatus = 'All';
      this.filteredStatuses = this.uniqueStatuses;
    }

    filterEvents(event: any) {
      const query = event.query?.toLowerCase()?.trim();

      this.bookingOrdersService.getDataBySearch(query)
        .pipe(throttleTime(300))
        .subscribe({
          next: (res: any) => {
            this.filteredEvents = res;
          },
          error: (err) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.title || 'Failed.',
            });
          }
        });
    }

    filterStatuses(event: any) {
      const query = event.query.toLowerCase();
      this.filteredStatuses = this.uniqueStatuses.filter(status =>
        status.toLowerCase().includes(query)
      );
    }

    openBookingDetails(event: any) {
      this.bookingOrdersService.getDataByBookingId(event.publicId).subscribe({
        next: (res: any) => {
          this.bookingDetails = res;
          this.paymentInfo = this.bookingDetails?.paymentInfo ? JSON.parse(this.bookingDetails?.paymentInfo)?.data : '';
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.title || 'Failed.',
          });
        }
      });
      this.dialogVisible = true;
    }

    bookingMetrics() {
      this.bookingOrdersService.getBookingMetrics(this.selectedEvent.id).subscribe({
        next: (res: any) => {
          this.bookingSummary = res;
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.error?.title || 'Failed.',
          });
        }
      });
    }

    exportReport() {
      this.confirmationService.confirm({
        message: 'Are you sure you want to export the booking order report?',
        header: 'Export Confirmation',
        icon: 'pi pi-info-circle',
        acceptButtonStyleClass: "p-button-success p-button-text",
        rejectButtonStyleClass: "p-button-text p-button-text",
        acceptIcon: "none",
        rejectIcon: "none",

        accept: () => {
          this.bookingOrdersService.exportBookingOrderReport(this.selectedEvent?.id ?? null, this.selectedProgramId)
            .subscribe({
              next: (res: any) => {
                this.downloadCSV(res);
                this.messageService.add({
                  severity: 'success',
                  summary: 'Export Successful',
                  detail: 'The booking order report has been successfully exported.'
                });
              },
              error: (err: any) => {
                this.messageService.add({
                  severity: 'error',
                  summary: 'Error',
                  detail: err?.error?.title || 'Failed.',
                });
              },
            });
        },
        reject: () => {
        }
      });
    }

    downloadCSV(response: any) {

      const csvHeaders = [
        'Event Name',
        'Order Number',
        'Order Date',
        'User Sub',
        'Number of Seats',
        'Price Per Seat',
        'VAT',
        'Service Charge',
        'Discount',
        'ETP Billing Amount',
        'Status',
        'TXN Id ETP',
        'Payment Method',
        'dGePayPaymentInfo'
      ]


      const escapeField = (field: string | number) =>
        typeof field === "string" && field.includes(",")
          ? `"${field.replace(/"/g, '""')}"`
          : field;

      const csvRows = response.map((item: any) => [
        escapeField(item.eventName),
        item.orderNumber,
        `"${new Date(item.orderDate).toLocaleString('en-US', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        })}"`,
        item.userSub,
        item.numberOfSeats,
        parseFloat(item?.pricePerSeat.toFixed(2)),
        parseFloat(item?.vat.toFixed(2)),
        parseFloat(item?.serviceCharge.toFixed(2)),
        parseFloat(item?.discount.toFixed(2)),
        parseFloat(item?.totalCharge.toFixed(2)),
        item.status,
        item.txnIdEtp,
        item?.paymentMethod,
        escapeField(item.dGePayPaymentInfo)
      ]);

      const csvContent =
        csvHeaders.join(",") + "\n" + csvRows.map((row: any) => row.join(",")).join("\n");

      const blob = new Blob([csvContent], { type: "text/csv" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.setAttribute("href", url);
      a.setAttribute("download", "Booking_Order_Report.csv");
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
}
