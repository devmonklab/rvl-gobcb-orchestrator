import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ReportService } from '../../services/report.service';
import { throttleTime } from 'rxjs';
import { BookingOrdersService } from '../../services/booking-orders.service';
import { IProgram } from '../../../events/models/program.model';
import { EventService } from '../../../events/services/event.service';
import { ProgramService } from '../../../../core/services/program.service';
import { PaymentDiscrepancyData } from '../../models/payment-discrepancy.model';

@Component({
  selector: 'app-billing-discrepancy',
  standalone: false,
  templateUrl: './billing-discrepancy.component.html',
  styleUrl: './billing-discrepancy.component.scss'
})
export class BillingDiscrepancyComponent {
  private readonly destroyRef = inject(DestroyRef);
  totalOverBilling: number = 0;
  totalUnderBilling: number = 0;
  totalNumberOfSeats: number = 0;
  PaymentDiscrepancyDetails: PaymentDiscrepancyData[] | undefined;
  filteredDiscrepancyDetails: PaymentDiscrepancyData[] = [];
  totalEtpChargeAmount: number = 0;
  totalGatewayChargedAmount: number = 0;
  filteredDetails: any[]=[];
  eventSearch: string = '';
  selectedEvent: any = null;
  filteredEvents: any[] = [];
  totalSummary: any={};
  isSearchPerformed: boolean = false;
  programs: IProgram[] = [];
  selectedProgramId: any;

  constructor(
    private readonly eventService: EventService,
    private readonly messageService: MessageService,
    private readonly reportService: ReportService,
    private readonly confirmationService: ConfirmationService,
    private readonly bookingOrdersService: BookingOrdersService,
    private readonly programService: ProgramService
  ) { }

  ngOnInit() {
    this.programService.programId$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(id=>{
      this.selectedProgramId = id;
    })
  }

  getPaymentDiscrepancyDetails() {
    const eventId = typeof this.selectedEvent === 'object' ? this.selectedEvent?.id : null;
    const programId = this.selectedProgramId;

    if (eventId === null && this.selectedEvent) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Please select a valid event from the suggestions.',
      });
      return;
    }

    this.reportService.getPaymentDiscrepancyDetails(programId, eventId)
      .subscribe({
        next: (res: any) => {
          this.PaymentDiscrepancyDetails = res;
          this.filteredDiscrepancyDetails = res;
          this.calculateTotalSummary();
          this.isSearchPerformed = true;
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

  calculateTotalSummary() {
    this.totalNumberOfSeats = 0;
    this.totalEtpChargeAmount = 0;
    this.totalGatewayChargedAmount = 0;
    this.totalOverBilling = 0;
    this.totalUnderBilling = 0;

    if (this.filteredDiscrepancyDetails) {
      this.filteredDiscrepancyDetails.forEach((event: PaymentDiscrepancyData) => {
        this.totalNumberOfSeats += event.numberOfSeats || 0;
        this.totalEtpChargeAmount += event.etpChargeAmount || 0;
        this.totalGatewayChargedAmount += event.gatewayChargedAmount || 0;
        this.totalOverBilling += event.overBilling || 0;
        this.totalUnderBilling += event.underBilling || 0;
      });
    }
  }


  exportReport() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to export the payment discrepancy report?',
      header: 'Export Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: "p-button-success p-button-text",
      rejectButtonStyleClass: "p-button-text p-button-text",
      acceptIcon: "none",
      rejectIcon: "none",

      accept: () => {
        const eventId = this.selectedEvent?.id;
        const programId = this.selectedProgramId;
        this.reportService.getPaymentDiscrepancyDetails(programId, eventId)
          .subscribe({
            next: (res: any) => {
              // Map old field names to new field names for backward compatibility
              const mappedData = res.map((item: any) => ({
                ...item,
                paymentGateway: item.paymentGateway || 'DGePay',
                gatewayChargedAmount: item.gatewayChargedAmount ?? item.dGePayChargedAmount ?? 0,
                gatewayMessage: item.gatewayMessage ?? item.dGePayMessage ?? '',
                gatewayCallbackData: item.gatewayCallbackData ?? item.dGePayCallbackData ?? ''
              }));
              this.filteredDiscrepancyDetails = mappedData;
              this.calculateTotalSummary();
              this.downloadCSV(this.filteredDiscrepancyDetails);
              this.messageService.add({
                severity: 'success',
                summary: 'Export Successful',
                detail: 'The payment discrepancy report has been successfully exported.'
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

  downloadCSV(response: PaymentDiscrepancyData[]) {
    this.totalOverBilling = 0;
    this.totalUnderBilling = 0;
    this.totalNumberOfSeats = 0;
    this.totalEtpChargeAmount = 0;
    this.totalGatewayChargedAmount = 0;

    const csvHeaders = [
      'Event Name',
      'Event Date-Time',
      'UserId',
      'Order Number',
      'Number of Seats',
      'Order Time',
      'ETP TXN Id',
      'Status',
      'ETP Billing Amount',
      'Payment Gateway',
      'Gateway Charged Amount',
      'Over Billing',
      'Under Billing',
      'Payment Method',
      'Gateway Message',
      'Gateway Callback Data'
    ];



    const escapeField = (field: string | number) =>
      typeof field === "string" && field.includes(",")
        ? `"${field.replace(/"/g, '""')}"`
        : field;

    const csvRows = response.map((item: PaymentDiscrepancyData) => [
      escapeField(item.eventName),
      `"${new Date(item.eventStartDateTime).toLocaleString('en-US', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      }).replace(',', '')}"`,
      item.userId,
      item.orderNumber,
      item.numberOfSeats,
      `"${new Date(item.orderTime).toLocaleString('en-US', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      }).replace(',', '')}"`,
      item.etpTxnId,
      item.status,
      item?.etpChargeAmount.toFixed(2),
      item.paymentGateway,
      item?.gatewayChargedAmount.toFixed(2),
      item?.overBilling ? item?.overBilling?.toFixed(2) : '',
      item?.underBilling ? item?.underBilling?.toFixed(2) : '',
      item.paymentMethod,
      escapeField(item.gatewayMessage),
      escapeField(item.gatewayCallbackData)
    ]);

    response.forEach((obj: PaymentDiscrepancyData) => {
      this.totalOverBilling += obj?.overBilling ?? 0;
      this.totalUnderBilling += obj?.underBilling ?? 0;
      this.totalNumberOfSeats += obj.numberOfSeats ?? 0;
      this.totalEtpChargeAmount += obj.etpChargeAmount ?? 0;
      this.totalGatewayChargedAmount += obj.gatewayChargedAmount ?? 0;
    });

    csvRows.push([
      'Total',
      '-',
      '-',
      '-',
      this.totalNumberOfSeats,
      '-',
      '-',
      '-',
      parseFloat(this.totalEtpChargeAmount.toFixed(2)),
      '-',
      parseFloat(this.totalGatewayChargedAmount.toFixed(2)),
      this.totalOverBilling == 0 ? '-' : parseFloat(this.totalOverBilling.toFixed(2)),
      this.totalUnderBilling == 0 ? '-' : parseFloat(this.totalUnderBilling.toFixed(2)),
      '-',
      '-',
      '-'
    ]);

    const csvContent =
      csvHeaders.join(",") + "\n" + csvRows.map((row: any) => row.join(",")).join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.setAttribute("href", url);
    a.setAttribute("download", "Payment_Discrepancy_Report.csv");
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
}
