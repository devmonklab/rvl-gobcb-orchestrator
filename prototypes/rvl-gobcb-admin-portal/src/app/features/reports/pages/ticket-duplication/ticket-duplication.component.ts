import { Component } from '@angular/core';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ReportService } from '../../services/report.service';
import { throttleTime } from 'rxjs';
import { BookingOrdersService } from '../../services/booking-orders.service';
import { DatePipe } from '@angular/common';

@Component({
  selector: 'app-ticket-duplication',
  standalone: false,
  templateUrl: './ticket-duplication.component.html',
  styleUrl: './ticket-duplication.component.scss'
})
export class TicketDuplicationComponent {
  duplicateEntries: any;
  duplicateEntryDetails: any;
  isDetailsDialogVisible: boolean = false;
  totalScannedTickets: number = 0;
  totalManualEntry: number = 0;
  totalDuplicateEntry: number = 0;
  filteredEvents: any[] = [];
  selectedEvent: any = '';
  totalEntryCount: number = 0;
  isSearchInitiated: boolean = false;

  constructor(
    private readonly messageService: MessageService,
    private readonly reportService: ReportService,
    private readonly bookingOrdersService: BookingOrdersService,
    private readonly datePipe: DatePipe,
    private readonly confirmationService: ConfirmationService
  ) { }

  ngOnInit() {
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

  fetchDuplicateEntryList() {
    if (!this.selectedEvent || typeof this.selectedEvent !== 'object') {
      this.messageService.add({
        severity: 'error',
        summary: 'Event Required',
        detail: 'Please select a valid event from the suggestions.',
      });
      return;
    }
    this.totalScannedTickets = 0;
    this.totalManualEntry = 0;
    this.totalDuplicateEntry = 0;

    this.reportService.fetchDuplicateEntryList(this.selectedEvent.id).subscribe({
      next: (response: any) => {
        this.duplicateEntries = response;
        this.isSearchInitiated = true;
        this.duplicateEntries.forEach((obj: {
          scannedTickets: number; manualEntry: number; duplicateEntry: number
        }) => {
          this.totalScannedTickets += obj.scannedTickets || 0;
          this.totalManualEntry += obj.manualEntry || 0;
          this.totalDuplicateEntry += obj.duplicateEntry || 0;
        });
      },
      error: (err) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.title || 'Failed.'
        });
      }
    });
  }

  fetchDuplicateEntryDetails(gateId: string) {
    this.isDetailsDialogVisible = true;
    this.reportService.fetchDuplicateEntryDetails(this.selectedEvent.id, gateId).subscribe({
      next: (response: any) => {
        this.duplicateEntryDetails = response;
        this.totalEntryCount = 0;
        this.duplicateEntryDetails.forEach((obj: {
          entryCount: number
        }) => {
          this.totalEntryCount += obj.entryCount || 0;
        });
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

  convertTo12HourFormat(dateTimeString: string): string {
    const date = new Date(dateTimeString);
    if (isNaN(date.getTime())) return '';
    const formattedDate = this.datePipe.transform(date, 'd MMM y hh:mm a');
    return formattedDate ?? '';
  }

  exportReport() {
    if (!this.selectedEvent) return;

    this.confirmationService.confirm({
      message: 'Are you sure you want to export the duplicate entry report?',
      header: 'Export Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: "p-button-success p-button-text",
      rejectButtonStyleClass: "p-button-text p-button-text",
      acceptIcon: "none",
      rejectIcon: "none",
      accept: () => {
        this.reportService.fetchDuplicateEntryDetails(this.selectedEvent.id, null)
          .subscribe({
            next: (response: any) => {
              this.downloadCSV(response);
              this.messageService.add({
                severity: 'success',
                summary: 'Export Successful',
                detail: 'The duplicate entry report has been successfully exported.'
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
    this.totalEntryCount = 0;
    response.forEach((obj: {
      entryCount: number
    }) => {
      this.totalEntryCount += obj.entryCount || 0;
    });

    const csvHeaders = [
      'Ticket Number',
      'Gate Name',
      'Checker Name',
      'Scanned Date-Time',
      'Entry Count'
    ];

    const escapeField = (field: string | number) =>
      typeof field === "string" && field.includes(",")
        ? `"${field.replace(/"/g, '""')}"`
        : field;

    const formatDate = (data: string | null): string => {
      if (!data) return '';

      return data
        .split(', ')
        .map((date: string) => this.convertTo12HourFormat(date))
        .join(', ');
    };

    const csvRows = response.map((item: any) => [
      escapeField(item.ticketNumber),
      escapeField(item.gate),
      escapeField(item.checkerName),
      escapeField(formatDate(item.entryTime)),
      parseFloat(item.entryCount.toFixed(2))
    ]);

    const totalRow = [
      "Total",
      "-",
      "-",
      "-",
      this.totalEntryCount
    ];
    csvRows.push(totalRow);

    const csvContent =
      csvHeaders.join(",") + "\n" + csvRows.map((row: any) => row.join(",")).join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.setAttribute("href", url);
    a.setAttribute("download", "Duplicate_Entry_Count_Report.csv");
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  trackById(index: number, item: any) {
    return item.id;
  }
}
