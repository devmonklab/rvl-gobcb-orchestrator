import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BookingOrdersService } from '../../../services/booking-orders.service';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ReportService } from '../../../services/report.service';
import { throttleTime } from 'rxjs';
import { ProgramService } from '../../../../../core/services/program.service';

@Component({
  selector: 'app-day-wise-revenue',
  standalone: false,
  templateUrl: './day-wise-revenue.component.html',
  styleUrl: './day-wise-revenue.component.scss'
})
export class DayWiseRevenueComponent {
  private readonly destroyRef = inject(DestroyRef);
  filteredEvents: any[] = [];
  selectedEvent: any;
  revenueReportData: any;
  totalSize: number = 0;
  rangeDates: Date[] = [];
  displayRecords:boolean = false;
  selectedProgramId: number = 0;

  constructor(
    private readonly bookingOrdersService: BookingOrdersService,
    private readonly messageService: MessageService,
    private readonly revenueReportService: ReportService,
    private readonly confirmationService: ConfirmationService,
    private readonly programService: ProgramService
  ) { }

  ngOnInit() {
    this.programService.programId$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(id => {
      this.selectedProgramId = id;
    });
  }

  filterEvents(event: any) {
    const query = event.query?.toLowerCase()?.trim();

    this.bookingOrdersService.getDataBySearch(query)
      .pipe(throttleTime(1000))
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

  getRevenueReport(): void {
    const eventId = typeof this.selectedEvent === 'object' ? this.selectedEvent?.id : 0;

    if (eventId === 0 && this.selectedEvent) {
      this.messageService.add({
          severity: 'warn',
          summary: 'Warn',
          detail: 'Please select a valid event from the suggestions.',
      });
      return;
   }

    if (this.rangeDates && this.rangeDates.length === 2) {
      const startDate = this.formatDate(this.rangeDates[0]);
      let endDate;
      if(this.rangeDates[1] === null) {
        endDate = startDate;
      } else {
        endDate = this.formatDate(this.rangeDates[1]);
      }

      this.revenueReportService.getDayWiseRevenueReport(startDate, endDate, eventId, this.selectedProgramId)
        .subscribe({
          next: (data) => {
            // this.revenueReportData = data;
            this.revenueReportData = data.sort((a: { date: string }, b: { date: string }) => new Date(a.date).getTime() - new Date(b.date).getTime());
            this.totalSize = data.length || 0;
            this.displayRecords = true;
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Report loaded successfully',
            });
          },
          error: (error) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: error?.error?.title || 'Failed to fetch revenue report.',
            });
          }
        });
    } else {
      this.messageService.add({
        severity: 'error',
        summary: 'Date Range Required',
        detail: 'Please select a valid date/date-range.',
      });
    }
  }

  formatDate(date: Date): string {
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    const year = date.getFullYear();
    return `${month}/${day}/${year}`;
  }

   exportReport() {
    if (!this.revenueReportData || this.revenueReportData.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'No Data',
        detail: 'There is no data to export.',
      });
      return;
    }

    this.confirmationService.confirm({
      message: 'Are you sure you want to export the day-wise revenue report?',
      header: 'Export Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: "p-button-success p-button-text",
      rejectButtonStyleClass: "p-button-text p-button-text",
      acceptIcon: "none",
      rejectIcon: "none",
      accept: () => {
        const csvHeaders = [
          'Event Name',
          'Date of Event',
          'Date of Purchase',
          'Tickets Sold',
          'Ticket Revenue (Excl. VAT & Service Charge)',
          'VAT Amount',
          'Service Charge Amount',
          'Total Revenue (Incl. VAT & Service Charge)'
        ];

        const csvRows = this.revenueReportData.map((item: any) => [
          item.eventName,
          item.eventDateTime,
          item.date,
          item.ticketsSold,
          item.ticketRevenueWithoutVatCharge,
          item.vat,
          item.serviceCharge,
          item.totalRevenue
        ]);

        const csvContent =
          csvHeaders.join(",") + "\n" + csvRows.map((row: any) => row.join(",")).join("\n");

        const blob = new Blob([csvContent], { type: "text/csv" });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.setAttribute("href", url);
        a.setAttribute("download", "Day_Wise_Revenue_Report.csv");
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);

        this.messageService.add({
          severity: 'success',
          summary: 'Export Successful',
          detail: 'The day-wise revenue report has been successfully exported.'
        });
      },
      reject: () => {
      }
    });
  }

}
