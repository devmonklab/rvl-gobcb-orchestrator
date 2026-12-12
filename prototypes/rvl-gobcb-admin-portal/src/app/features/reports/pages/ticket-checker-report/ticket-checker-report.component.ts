import { Component } from '@angular/core';
import { BookingOrdersService } from '../../services/booking-orders.service';
import { ConfirmationService, MessageService } from 'primeng/api';
import { throttleTime } from 'rxjs';
import { ReportService } from '../../services/report.service';

@Component({
  selector: 'app-ticket-checker-report',
  standalone: false,
  templateUrl: './ticket-checker-report.component.html',
  styleUrl: './ticket-checker-report.component.scss'
})
export class TicketCheckerReportComponent {
  checkerDetails: any;
  selectedEvent: any = '';
  filteredEvents: any[] = [];
  manualEntryTicketIds: any;
  totalEntryCount: number = 0;
  totalManualEntryCount: number  = 0;
  totalDuplicateEntryCount: number = 0;
  isEmpty: boolean = false;
  
  constructor(
    private readonly bookingOrdersService: BookingOrdersService,
    private readonly messageService: MessageService,
    private readonly reportService: ReportService,
    private readonly confirmationService: ConfirmationService
  ) { }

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
            detail: err?.error?.title || 'Failed.',
          });
        }
      });
  }

  getCheckerReport() {
    if (!this.selectedEvent || typeof this.selectedEvent !== 'object') {
      this.messageService.add({
        severity: 'error', 
        summary: 'Event Required', 
        detail: 'Please select an event from the suggestions.'});
      return;
    }
    const eventId = this.selectedEvent?.id || 0;
    this.totalDuplicateEntryCount = 0;
    this.totalEntryCount = 0;
    this.totalManualEntryCount = 0;

    this.reportService.getCheckerReport(eventId).subscribe({
      next: (response: any) => {
        this.checkerDetails = response;
        this.checkerDetails.forEach((obj: { data: { duplicateEntryCount: number; entryCount: number; manualEntryCount: number } }) => {
          this.totalDuplicateEntryCount += obj.data.duplicateEntryCount || 0;
          this.totalEntryCount += obj.data.entryCount || 0;
          this.totalManualEntryCount += obj.data.manualEntryCount || 0;
        });
        this.isEmpty = true;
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

  getDuplicateEntry(data: any) {
    let ticketCheckerGateIds: string[] = data.ticketCheckerGateId.split(',');
    this.reportService.getManualEntry(data.eventId, ticketCheckerGateIds).subscribe({
      next: (response: any) => {
        this.manualEntryTicketIds = response;
        data.isDetailsShow = true;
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
    if (!this.selectedEvent?.id) {
      return;
    }

    this.confirmationService.confirm({
      message: 'Are you sure you want to export the ticket checker report?',
      header: 'Export Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: "p-button-success p-button-text",
      rejectButtonStyleClass: "p-button-text p-button-text",
      acceptIcon: "none",
      rejectIcon: "none",

      accept: () => {
        this.reportService.ticketCheckerGateReportExport(this.selectedEvent?.id)
          .subscribe({
            next: (res: any) => {
              this.downloadCSV(res);
              this.messageService.add({
                severity: 'success',
                summary: 'Export Successful',
                detail: 'The ticket checker report has been successfully exported.'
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
      "Ticket Number",
      "Gate Name",
      "Ticket Type",
      "Checker Name",
      "Entry Count"
    ];

    const escapeField = (field: string | number) =>
      typeof field === "string" && field.includes(",")
        ? `"${field.replace(/"/g, '""')}"`
        : field;

    const csvRows = response.map((item: any) => [
      item.ticketNumber,
      escapeField(item.ticketCheckerGateName),
      escapeField(item.ticketType),
      escapeField(item.ticketCheckerName),
      item.entryCount
    ]);

    const csvContent =
      csvHeaders.join(",") + "\n" + csvRows.map((row: any) => row.join(",")).join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.setAttribute("href", url);
    a.setAttribute("download", "Ticket_Checker_Report.csv");
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
}
