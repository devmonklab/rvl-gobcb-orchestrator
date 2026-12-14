import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BookingOrdersService } from '../../../services/booking-orders.service';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ReportService } from '../../../services/report.service';
import { IProgram } from '../../../../events/models/program.model';
import { EventService } from '../../../../events/services/event.service';
import { ProgramService } from '../../../../../core/services/program.service';

@Component({
  selector: 'app-summary',
  standalone: false,
  templateUrl: './summary.component.html',
  styleUrl: './summary.component.scss'
})
export class SummarySalesComponent {
  private readonly destroyRef = inject(DestroyRef);
  salesSummaryDetails: any;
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
      this.getSalesSummaryDetails(this.selectedProgramId);
    });
    //this.getRevenueSummaryDetails();
  }



  getSalesSummaryDetails(programId: number | null) {
    this.totalCapacity = 0;
    this.totalOnlineCapacity = 0;
    this.totalOnlineSold = 0;
    this.totalRemainingOnlineSeats = 0;

    this.reportService.getSalesSummaryDetails(programId)
      .subscribe({
        next: (res: any) => {
          this.salesSummaryDetails = res;
          this.salesSummaryDetails.forEach((obj: { totalCapacity: number; onlineCapacity: number; onlineSold: number ,remainingOnlineSeats: number; onlineRevenue: number; vat: number}) => {
            this.totalCapacity += obj.totalCapacity || 0;
            this.totalOnlineCapacity += obj.onlineCapacity || 0;
            this.totalOnlineSold += obj.onlineSold || 0;
            this.totalRemainingOnlineSeats += obj.remainingOnlineSeats || 0;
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
      message: 'Are you sure you want to export the sales summary report?',
      header: 'Export Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: "p-button-success p-button-text",
      rejectButtonStyleClass: "p-button-text p-button-text",
      acceptIcon: "none",
      rejectIcon: "none",

      accept: () => {
        this.reportService.getSalesSummaryDetails(this.selectedProgramId)
          .subscribe({
            next: (res: any) => {
              this.downloadCSV(res);
              this.messageService.add({
                severity: 'success',
                summary: 'Export Successful',
                detail: 'The sales summary report has been successfully exported.'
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
      'Total Capacity',
      'Online Capacity',
      'Online Capacity %',
      'Online Sold',
      'Online Sold %',
      'Remaining Online Seats'
    ];
    


    const escapeField = (field: string | number) =>
      typeof field === "string" && field.includes(",")
        ? `"${field.replace(/"/g, '""')}"`
        : field;

    const csvRows = response.map((item: any) => [
      escapeField(item.eventName),
      item.totalCapacity,
      item.onlineCapacity,
      parseFloat(item.onlineCapacityPercentage.toFixed(2)),
      item.onlineSold,
      parseFloat(item.onlineSoldPercentage.toFixed(2)),
      item.remainingOnlineSeats
    ]);

    const totalRow=[
      "Total Summary",
      this.totalCapacity,
      this.totalOnlineCapacity,
      " ",
      this.totalOnlineSold,
      " ",
      this.totalRemainingOnlineSeats
    ];
    csvRows.push(totalRow);

    const csvContent =
      csvHeaders.join(",") + "\n" + csvRows.map((row: any) => row.join(",")).join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.setAttribute("href", url);
    a.setAttribute("download", "Sales_Summary_Report.csv");
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
}
