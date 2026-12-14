import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BookingOrdersService } from '../../../services/booking-orders.service';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ReportService } from '../../../services/report.service';
import { throttleTime } from 'rxjs';
import { IProgram } from '../../../../events/models/program.model';
import { ProgramService } from '../../../../../core/services/program.service';

@Component({
  selector: 'app-event-wise-sales',
  standalone: false,
  templateUrl: './event-wise-sales.component.html',
  styleUrl: './event-wise-sales.component.scss'
})
export class EventWiseSalesComponent {
  private readonly destroyRef = inject(DestroyRef);
  selectedEvent: any = '';
  filteredEvents: any[] = [];
  salesDetailsByEvent: any;
  totalSummary: any = {};
  selectedProgramId: number = 0;

  constructor(
    private readonly bookingOrdersService: BookingOrdersService,
    private readonly messageService: MessageService,
    private readonly reportService: ReportService,
    private readonly confirmationService: ConfirmationService,
    private readonly programService: ProgramService
  ) { }

  ngOnInit() {
    this.programService.programId$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((id: number) => {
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
            detail: err?.error?.title || 'Failed.',
          });
        }
      });
  }

  getEventWiseSalesReport() {
    const eventId = typeof this.selectedEvent === 'object' ? this.selectedEvent?.id : 0;
    const programId = this.selectedProgramId;

    if (eventId === 0 && this.selectedEvent) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warn',
        detail: 'Please select a valid event from the suggestions.',
      });
      return;
    }

    this.reportService.getEventWiseSalesReport(eventId, programId).subscribe({
      next: (res: any) => {
        this.salesDetailsByEvent = res;
        this.calculateTotalSummary();
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: eventId
            ? `Sales report for Event ID ${eventId} loaded successfully.`
            : 'Sales reports loaded for all events successfully.',
        });
      },
      error: (err: any) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.title || 'Failed to load sales report.',
        });
      },
    });
  }

  calculateTotalSummary() {
    const initialSummary = {
      totalCapacity: 0,
      onlineCapacity: 0,
      onlineSold: 0,
      remainingOnlineSeats: 0,
      totalReserved: 0,
      foc: 0,
      partnerSale: 0,
      partnerSalePrint: 0,
      partnerSaleInHand: 0,
    };

    this.totalSummary = this.salesDetailsByEvent.reduce((acc: typeof initialSummary, event:any) => ({
      totalCapacity: acc.totalCapacity + event.totalCapacity,
      onlineCapacity: acc.onlineCapacity + event.onlineCapacity,
      onlineSold: acc.onlineSold + event.onlineSold,
      remainingOnlineSeats: acc.remainingOnlineSeats + event.remainingOnlineSeats,
      totalReserved: acc.totalReserved + event.totalReserved,
      foc: acc.foc + event.foc,
      partnerSale: acc.partnerSale + event.partnerSale,
      partnerSalePrint: acc.partnerSalePrint + event.partnerSalePrint,
      partnerSaleInHand: acc.partnerSaleInHand + event.partnerSaleInHand,
    }), initialSummary);
  }

  exportReport() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to export the sales report?',
      header: 'Export Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: "p-button-success p-button-text",
      rejectButtonStyleClass: "p-button-text p-button-text",
      acceptIcon: "none",
      rejectIcon: "none",

      accept: () => {
        this.reportService.getEventWiseSalesReport(this.selectedEvent?.id, this.selectedProgramId)
          .subscribe({
            next: (res: any) => {
              this.downloadCSV(res);
              this.messageService.add({
                severity: 'success',
                summary: 'Export Successful',
                detail: 'The sales report has been successfully exported.',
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
      "Event Name",
      "Gallery",
      "Event Date",
      "Total Capacity",
      "Online Capacity",
      "Online Capacity (%)",
      "Online Sold",
      "Online Sold (%)",
      "Remaining Online Seats",
      "Total Reserved",
      "Reserved (%)",
      "FOC",
      "FOC (%)",
      "Partner Sale",
      "Partner Sale (%)",
      "Partner Sale Print",
      "Partner Sale Print (%)",
      "Partner Sale In Hand",
      "Partner Sale In Hand (%)",
    ];

      const formatDateTime = (dateString: string) => {
        const date = new Date(dateString);
        const formattedDate = date.toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        }).replace('', '');
      
        const formattedTime = date.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        });
      
        return `${formattedDate}, ${formattedTime}`;
      };

    const escapeField = (field: string | number) =>
      typeof field === "string" && field.includes(",")
        ? `"${field.replace(/"/g, '""')}"`
        : field;

    const csvRows = response.map((event: any) => [
      escapeField(event.eventName),
      escapeField(event.gallery),
      escapeField(formatDateTime(event.startDateTime)),
      event.totalCapacity,
      event.onlineCapacity,
      parseFloat(event.onlineCapacityPercentage.toFixed(2)),
      event.onlineSold,
      parseFloat(event.onlineSoldPercentage.toFixed(2)),
      event.remainingOnlineSeats,
      event.totalReserved,
      parseFloat(event.reservedPercentage.toFixed(2)),
      event.foc,
      parseFloat(event.focPercentage.toFixed(2)),
      event.partnerSale,
      parseFloat(event.partnerSalePercentage.toFixed(2)),
      event.partnerSalePrint,
      parseFloat(event.partnerSalePrintPercentage.toFixed(2)),
      event.partnerSaleInHand,
      parseFloat(event.partnerSaleInHandPercentage.toFixed(2)),
    ]);

    const totals= response.reduce((acc: any, event: any) => {
      acc.totalCapacity += event.totalCapacity;
      acc.onlineCapacity += event.onlineCapacity;
      acc.onlineSold += event.onlineSold;
      acc.remainingOnlineSeats += event.remainingOnlineSeats;
      acc.totalReserved += event.totalReserved;
      acc.foc += event.foc;
      acc.partnerSale += event.partnerSale;
      acc.partnerSalePrint += event.partnerSalePrint;
      acc.partnerSaleInHand += event.partnerSaleInHand;
      return acc;
    },{
      totalCapacity: 0,
      onlineCapacity: 0,
      onlineSold: 0,
      remainingOnlineSeats: 0,
      totalReserved: 0,
      foc: 0,
      partnerSale: 0,
      partnerSalePrint: 0,
      partnerSaleInHand: 0,
    });

    const totalRow = [
      "Total Summary",
      " ",
      " ",
      totals.totalCapacity,
      totals.onlineCapacity,
      " ",
      totals.onlineSold,
      " ",
      totals.remainingOnlineSeats,
      totals.totalReserved,
      " ",
      totals.foc,
      " ",
      totals.partnerSale,
      " ",
      totals.partnerSalePrint,
      " ",
      totals.partnerSaleInHand,
      " ",
    ];

    csvRows.push(totalRow);

    const csvContent =
      csvHeaders.join(",") + "\n" + csvRows.map((row: any) => row.join(",")).join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.setAttribute("href", url);
    a.setAttribute("download", "Event_Wise_Sales_Report.csv");
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
}