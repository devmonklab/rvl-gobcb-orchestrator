import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BookingOrdersService } from '../../../services/booking-orders.service';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ReportService } from '../../../services/report.service';
import { IProgram } from '../../../../events/models/program.model';
import { EventService } from '../../../../events/services/event.service';
import { ProgramService } from '../../../../../core/services/program.service';

@Component({
  selector: 'app-revenue-summary',
  standalone: false,
  templateUrl: './revenue-summary.component.html',
  styleUrl: './revenue-summary.component.scss'
})
export class RevenueSummaryComponent {
  private readonly destroyRef = inject(DestroyRef);
  revenueSummaryDetails: any;
  totalCapacity: number = 0;
  totalOnlineCapacity: number = 0;
  totalOnlineSold: number = 0;
  totalRemainingOnlineSeats: number = 0;
  totalOnlineRevenue: number = 0;
  totalVAT: number = 0;
  programs: IProgram[] = [];
  selectedProgramId: any;

  constructor(
    private readonly eventService: EventService,
    private readonly bookingOrdersService: BookingOrdersService,
    private readonly messageService: MessageService,
    private readonly reportService: ReportService,
    private readonly confirmationService: ConfirmationService,
    private readonly programService: ProgramService
  ) { }

  ngOnInit() {
     this.programService.programId$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(id => {
      this.selectedProgramId = id;
      this.getRevenueSummaryDetails(this.selectedProgramId);
    });
    //this.getRevenueSummaryDetails();
  }



  getRevenueSummaryDetails(programId: number | null) {
    this.totalCapacity = 0;
    this.totalOnlineCapacity = 0;
    this.totalOnlineSold = 0;
    this.totalRemainingOnlineSeats = 0;
    this.totalOnlineRevenue = 0;
    this.totalVAT = 0;

    this.reportService.getRevenueSummaryDetails(programId)
      .subscribe({
        next: (res: any) => {
          this.revenueSummaryDetails = res;
          this.revenueSummaryDetails.forEach((obj: { totalCapacity: number; onlineCapacity: number; onlineSold: number, remainingOnlineSeats: number; onlineRevenue: number; vat: number }) => {
            this.totalCapacity += obj.totalCapacity || 0;
            this.totalOnlineCapacity += obj.onlineCapacity || 0;
            this.totalOnlineSold += obj.onlineSold || 0;
            this.totalRemainingOnlineSeats += obj.remainingOnlineSeats || 0;
            this.totalOnlineRevenue += obj.onlineRevenue || 0;
            this.totalVAT += obj.vat || 0;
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
  }

  exportReport() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to export the revenue summary report?',
      header: 'Export Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: "p-button-success p-button-text",
      rejectButtonStyleClass: "p-button-text p-button-text",
      acceptIcon: "none",
      rejectIcon: "none",

      accept: () => {
        this.reportService.getRevenueSummaryDetails(this.selectedProgramId)
          .subscribe({
            next: (res: any) => {
              this.downloadCSV(res);
              this.messageService.add({
                severity: 'success',
                summary: 'Export Successful',
                detail: 'The revenue summary report has been successfully exported.'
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
    this.totalOnlineCapacity = 0;
    this.totalOnlineSold = 0;
    this.totalRemainingOnlineSeats = 0;
    this.totalOnlineRevenue = 0;
    this.totalVAT = 0;
    
    const csvHeaders = [
      'Event Name',
      'Total Capacity',
      'Online Capacity',
      'Online Capacity %',
      'Online Sold',
      'Online Sold %',
      'Remaining Online Seats',
      'Online Revenue (BDT)',
      'VAT'
    ];



    const escapeField = (field: string | number) =>
      typeof field === "string" && field.includes(",")
        ? `"${field.replace(/"/g, '""')}"`
        : field;

    const csvRows = response.map((item: any) => [
      escapeField(item.eventName),
      item.totalCapacity,
      item.onlineCapacity,
      parseFloat(item?.onlineCapacityPercentage.toFixed(2)),
      item.onlineSold,
      parseFloat(item?.onlineSoldPercentage.toFixed(2)),
      item.remainingOnlineSeats,
      parseFloat(item?.onlineRevenue.toFixed(2)),
      parseFloat(item?.vat.toFixed(2))
    ]);

    response.forEach((obj: { totalCapacity: number; onlineCapacity: number; onlineSold: number, remainingOnlineSeats: number; onlineRevenue: number; vat: number }) => {
      this.totalCapacity += obj.totalCapacity || 0;
      this.totalOnlineCapacity += obj.onlineCapacity || 0;
      this.totalOnlineSold += obj.onlineSold || 0;
      this.totalRemainingOnlineSeats += obj.remainingOnlineSeats || 0;
      this.totalOnlineRevenue += obj.onlineRevenue || 0;
      this.totalVAT += obj.vat || 0;
    });

    csvRows.push([
      'Total',
      this.totalCapacity,
      this.totalOnlineCapacity,
      '',
      this.totalOnlineSold,
      '',
      this.totalRemainingOnlineSeats,
      `BDT ${parseFloat(this?.totalOnlineRevenue.toFixed(2))}`,
      `BDT ${parseFloat(this?.totalVAT.toFixed(2))}`
    ]);

    const csvContent =
      csvHeaders.join(",") + "\n" + csvRows.map((row: any) => row.join(",")).join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.setAttribute("href", url);
    a.setAttribute("download", "Revenue_Summary_Report.csv");
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
}
