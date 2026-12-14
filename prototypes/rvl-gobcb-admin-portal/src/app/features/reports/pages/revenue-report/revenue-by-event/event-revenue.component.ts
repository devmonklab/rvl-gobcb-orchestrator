import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BookingOrdersService } from '../../../services/booking-orders.service';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ReportService } from '../../../services/report.service';
import { throttleTime } from 'rxjs';
import { ProgramService } from '../../../../../core/services/program.service';

@Component({
  selector: 'app-revenue-by-event',
  standalone: false,
  templateUrl: './event-revenue.component.html',
  styleUrl: './event-revenue.component.scss'
})
export class EventRevenueComponent {
  private readonly destroyRef = inject(DestroyRef);
  revenueDetailsByEvent: any;
  eventId: number | null = null;
  selectedEvent: any = '';
  filteredEvents: any[] = [];

  totalCapacity: number = 0;
  totalReserved: number = 0;
  totalOnlineCapacity: number = 0;
  totalOnlineSold: number = 0;
  totalRemainingOnlineSeats: number = 0;
  totalOnlineRevenue: number = 0;
  totalVAT: number = 0;
  totalFoc: number = 0;
  totalPartnerSale: number = 0;
  totalPartnerSalePrint: number = 0;
  totalPartnerSaleInHand: number = 0;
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

  exportReport() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to export the event revenue report?',
      header: 'Export Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: "p-button-success p-button-text",
      rejectButtonStyleClass: "p-button-text p-button-text",
      acceptIcon: "none",
      rejectIcon: "none",

      accept: () => {
        this.reportService.getEventRevenueDetails(this.selectedEvent?.id)
          .subscribe({
            next: (res: any) => {
              this.downloadCSV(res);
              this.messageService.add({
                severity: 'success',
                summary: 'Export Successful',
                detail: 'The event revenue report has been successfully exported.'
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
    this.totalCapacity = 0;
    this.totalReserved = 0;
    this.totalOnlineCapacity = 0;
    this.totalOnlineSold = 0;
    this.totalRemainingOnlineSeats = 0;
    this.totalOnlineRevenue = 0;
    this.totalVAT = 0;
    this.totalFoc = 0;
    this.totalPartnerSale = 0;
    this.totalPartnerSalePrint = 0;
    this.totalPartnerSaleInHand = 0;

    const csvHeaders = [
      'Event Name',
      'Gallery',
      'Event Date',
      'Seating Capacity',
      'Offline Capacity',
      'Online Capacity',
      'Online Capacity %',
      'Online Actual Sold',
      'Online Actual Sold %',
      'Remaining Online Seats',
      'Online Revenue (BDT)',
      'VAT',
      'Total Reservation',
      'Total Reservation %',
      'FOC',
      'FOC %',
      'Partner Sale',
      'Partner Sale %',
      'Partner Print',
      'Partner Print %',
      'Remaining for Partner',
      'Remaining for Partner %'
    ]


    const escapeField = (field: string | number) =>
      typeof field === "string" && field.includes(",")
        ? `"${field.replace(/"/g, '""')}"`
        : field;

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

    const csvRows = response.map((item: any) => [
      escapeField(item.eventName),
      escapeField(item.gallery),
      escapeField(formatDateTime(item.startDateTime)),
      item.totalCapacity,
      item.totalReserved,
      item.onlineCapacity,
      parseFloat(item?.onlineCapacityPercentage.toFixed(2)),
      item.onlineSold,
      parseFloat(item?.onlineSoldPercentage.toFixed(2)),
      item.remainingOnlineSeats,
      parseFloat(item?.onlineRevenue.toFixed(2)),
      parseFloat(item?.vat.toFixed(2)),
      item.totalReserved,
      parseFloat(item?.reservedPercentage.toFixed(2)),
      item.foc,
      parseFloat(item?.focPercentage.toFixed(2)),
      item.partnerSale,
      parseFloat(item?.partnerSalePercentage.toFixed(2)),
      item.partnerSalePrint,
      parseFloat(item?.partnerSalePrintPercentage.toFixed(2)),
      item.partnerSaleInHand,
      parseFloat(item?.partnerSaleInHandPercentage.toFixed(2))
    ]);
    
    response.forEach((obj: {
      totalCapacity: number; totalReserved: number; onlineCapacity: number, onlineSold: number; remainingOnlineSeats: number; onlineRevenue: number, vat: number,
      foc: number, partnerSale: number, partnerSalePrint: number, partnerSaleInHand: number
    }) => {
      this.totalCapacity += obj.totalCapacity || 0;
      this.totalReserved += obj.totalReserved || 0;
      this.totalOnlineCapacity += obj.onlineCapacity || 0;
      this.totalOnlineSold += obj.onlineSold || 0;
      this.totalRemainingOnlineSeats += obj.remainingOnlineSeats || 0;
      this.totalOnlineRevenue += obj.onlineRevenue || 0;
      this.totalVAT += obj.vat || 0;
      this.totalFoc += obj.foc || 0;
      this.totalPartnerSale += obj.partnerSale || 0;
      this.totalPartnerSalePrint += obj.partnerSalePrint || 0;
      this.totalPartnerSaleInHand += obj.partnerSaleInHand || 0;
    });
    
    csvRows.push([
      'Total',
      '',
      '',
      this.totalCapacity,
      this.totalReserved,
      this.totalOnlineCapacity,
      '',
      this.totalOnlineSold,
      '',
      this.totalRemainingOnlineSeats,
      parseFloat(this.totalOnlineRevenue.toFixed(2)),
      parseFloat(this.totalVAT.toFixed(2)),
      this.totalReserved,
      '',
      this.totalFoc,
      '',
      this.totalPartnerSale,
      '',
      this.totalPartnerSalePrint,
      '',
      this.totalPartnerSaleInHand,
      ''
    ]);

    const csvContent =
      csvHeaders.join(",") + "\n" + csvRows.map((row: any) => row.join(",")).join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.setAttribute("href", url);
    a.setAttribute("download", "Event_Revenue_Report.csv");
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  getEventRevenueDetails() {
    this.totalCapacity = 0;
    this.totalReserved = 0;
    this.totalOnlineCapacity = 0;
    this.totalOnlineSold = 0;
    this.totalRemainingOnlineSeats = 0;
    this.totalOnlineRevenue = 0;
    this.totalVAT = 0;
    this.totalFoc = 0;
    this.totalPartnerSale = 0;
    this.totalPartnerSalePrint = 0;
    this.totalPartnerSaleInHand = 0;

    const eventID = typeof this.selectedEvent === 'object' ? this.selectedEvent?.id : null;
    const programId = this.selectedProgramId;

    if (eventID === null && this.selectedEvent) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warn',
        detail: 'Please select a valid event from the suggestions.',
      });
      return;
    }

    this.reportService.getEventRevenueDetails(eventID, programId).subscribe({
      next: (response: any) => {
        this.revenueDetailsByEvent = response;
        this.revenueDetailsByEvent.forEach((obj: {
          totalCapacity: number; totalReserved: number; onlineCapacity: number, onlineSold: number; remainingOnlineSeats: number; onlineRevenue: number, vat: number,
          foc: number, partnerSale: number, partnerSalePrint: number, partnerSaleInHand: number
        }) => {
          this.totalCapacity += obj.totalCapacity || 0;
          this.totalReserved += obj.totalReserved || 0;
          this.totalOnlineCapacity += obj.onlineCapacity || 0;
          this.totalOnlineSold += obj.onlineSold || 0;
          this.totalRemainingOnlineSeats += obj.remainingOnlineSeats || 0;
          this.totalOnlineRevenue += obj.onlineRevenue || 0;
          this.totalVAT += obj.vat || 0;
          this.totalFoc += obj.foc || 0;
          this.totalPartnerSale += obj.partnerSale || 0;
          this.totalPartnerSalePrint += obj.partnerSalePrint || 0;
          this.totalPartnerSaleInHand += obj.partnerSaleInHand || 0;
        });
        this.messageService.add({
          severity: 'success',
          summary: 'Successful',
          detail: eventID
          ? `Revenue report for Event ID ${eventID} loaded successfully.`
          : 'Revenue report for all events loaded successfully.',
        });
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
}
