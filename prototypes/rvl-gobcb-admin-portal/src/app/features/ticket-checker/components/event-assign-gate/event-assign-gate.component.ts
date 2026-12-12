import { ChangeDetectorRef, Component, Input, OnChanges, OnDestroy, OnInit, SimpleChanges } from '@angular/core';
import { TicketCheckerService } from '../../services/ticket-checker.service';
import { UIComponentModule } from '../../../../shared/uicomponent/uicomponent.module';
import { DateFormatPipe } from '../../../../shared/pipes/date-format.pipe';
import { ToggleButtonChangeEvent } from 'primeng/togglebutton';
import { ConfirmationService, MessageService } from 'primeng/api';

@Component({
  selector: 'app-event-assign-gate',
  standalone: true,
  imports: [UIComponentModule, DateFormatPipe],
  templateUrl: './event-assign-gate.component.html',
  styleUrl: './event-assign-gate.component.scss',
})
export class EventAssignGateComponent implements OnInit, OnDestroy, OnChanges {
  @Input() userId: string = '';
  eventsGates: any[] = [];

  constructor(
    private readonly ticketCheckerService: TicketCheckerService,
    private readonly messageService: MessageService,
    private readonly confirmationService: ConfirmationService
  ) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['userId'] && changes['userId'].currentValue !== changes['userId'].previousValue) {
      this.eventsGates = [];
      this.fetchDataByUserId();
    }
  }

  ngOnDestroy(): void {
    this.eventsGates = [];
  }

  ngOnInit(): void {
    this.fetchDataByUserId();
  }

  toggleDownload(value: ToggleButtonChangeEvent, eventsGate: any) {
    this.confirmationService.confirm({
      message: 'Are you sure you want to update download status?',
      header: 'Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-danger p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',

      accept: () => {
        this.ticketCheckerService.updateDownloadStatus(this.userId, eventsGate.userGateId, value.checked).subscribe({
          next: (res: any) => {
            this.messageService.add({ severity: 'info', summary: 'Confirmed', detail: 'Download status updated' });
          },
          error: (err) => {
            this.fetchDataByUserId();
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
          },
        });
      },
      reject: () => {
        this.fetchDataByUserId();
      },
    });
  }

  private fetchDataByUserId() {
    this.ticketCheckerService.getTicketCheckerGates(this.userId).subscribe((data: any) => {
      this.eventsGates = data;
    });
  }

  removeGateUser(eventsGate: any) {
    this.confirmationService.confirm({
      message: 'Are you sure you want to remove this user?',
      header: 'Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-danger p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',

      accept: () => {
        this.ticketCheckerService.removeUser(eventsGate.userGateId).subscribe({
          next: (res: any) => {
            this.fetchDataByUserId();
            this.messageService.add({ severity: 'info', summary: 'Confirmed', detail: 'User removed' });
          },
          error: (err) => {
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
          },
        });
      },
      reject: () => {},
    });
  }
}
