import { Component, Input, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { RaffleDrawWinnerService } from '../../services/raffle-draw-winner.service';
import { DatePipe } from '@angular/common';
@Component({
  selector: 'app-raffle-draw',
  templateUrl: './raffle-draw.component.html',
  styleUrl: './raffle-draw.component.scss'
})
export class RaffleDrawComponent implements OnInit {

  @Input() eventId: number = 0;
  raffleDrawWinnerList: any[] = [];
  queryModel: any = { pageSize: 20 };
  totalSize: number = 0;
  showWinnerModal: boolean = false;
  isTicketValidated: boolean = false;
  winnerForm: FormGroup;
  eventPublicId: string = '';

  constructor(
    private fb: FormBuilder,
    private readonly messageService: MessageService,
    private readonly raffleDrawWinnerService: RaffleDrawWinnerService,
    private readonly datePipe: DatePipe,
  ) {
    this.winnerForm = this.fb.group({
      eventLongId: this.eventId,
      ticketNumber: ['', Validators.required],
      ticketHolderName: [''],
      ticketHolderIdentification: ['',[Validators.pattern(/^\d{10}$/)]],
      orderNumber: [''],
      ticketType: ['', Validators.required],
      bookingOrderDateTime: [''],
      eventPublicId: ['']
    });
  }

  ngOnInit(): void {
    this.fetchWinners();
  }

  openCreateWinnerModal() {
    this.winnerForm.reset();
    this.winnerForm.enable();
    this.isTicketValidated = false;
    this.showWinnerModal = true;
  }

  preventLeadingWhitespace(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.value.startsWith(' ')) {
      input.value = input.value.trimStart(); 
      this.winnerForm.get('ticketHolderName')?.setValue(input.value); 
    }
  }

  onPhoneKeyDown(event: KeyboardEvent): void {
    const allowedKeys = [
      'Backspace',
      'ArrowLeft',
      'ArrowRight',
      'Tab',
      'Delete',
    ];
    const controlKeys = ['c', 'v', 'a'];
    const input = event.target as HTMLInputElement;
    const cursorPosition = input.selectionStart || 0;
    const isFirstPosition = cursorPosition === 0;
    const isNumberKey = /^\d$/.test(event.key);

    const isCopyPaste =
      event.ctrlKey && controlKeys.includes(event.key.toLowerCase());

    if (
      (!allowedKeys.includes(event.key) && !isNumberKey && !isCopyPaste) || 
      (event.key === '0' && isFirstPosition) 
    ) {
      event.preventDefault();
    }
  }

  onPhonePaste(event: ClipboardEvent): void {
    const pastedData = event.clipboardData?.getData('text') || '';
    const input = event.target as HTMLInputElement;

    const invalidPrefixes = ['+', '880', '80', '0'];

    let cleanedData = pastedData;
    for (const prefix of invalidPrefixes) {
      if (cleanedData.startsWith(prefix)) {
        cleanedData = cleanedData.slice(prefix.length);
      }
    }

    if (!/^\d+$/.test(cleanedData)) {
      event.preventDefault();
      return;
    }

    if (cleanedData.length !== 10) {
      event.preventDefault();
      return;
    }

    event.preventDefault();
    this.winnerForm.get('ticketHolderIdentification')?.setValue(cleanedData);
  }

  fetchWinners() {
    this.raffleDrawWinnerService.getRaffleDrawWinners(this.eventId).subscribe({
      next: (winners) => {
        this.raffleDrawWinnerList = winners.map(winner => ({
          ...winner,
          ticketType: winner.ticketType === 'User' ? 'Online' : winner.ticketType,

        }));
        this.totalSize = winners.length;
      },
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: error?.erroe?.title || 'Failed to load winners'
        });
      }
    });
  }

  validateTicket() {
    const ticketNumber = this.winnerForm.get('ticketNumber')?.value;
    if (!ticketNumber) {
      this.messageService.add({ 
        severity: 'error', 
        summary: 'Ticket ID is required', 
        detail: 'Enter a ticket id' });
      return;
    }

    this.raffleDrawWinnerService.validateTicket(this.eventId, ticketNumber).subscribe({
      next: (data) => {
        this.isTicketValidated = true;
        const typeOfTicket = data.ticketType === 'User' ? 'Online' : data.ticketType;
        this.eventPublicId = data.eventPublicId;
        let phoneNumber = '';
        if(data.ticketHolderIdentification){
           phoneNumber = data.ticketHolderIdentification.startsWith('+880') 
        ? data.ticketHolderIdentification.slice(4) 
        : data.ticketHolderIdentification;
        }
        const bookingDate = data.bookingOrderDateTime ? this.datePipe.transform(data.bookingOrderDateTime, 'MM/dd/yyyy hh:mm:ss a') : '';
        this.winnerForm.patchValue({
          ticketNumber: data.ticketNumber,
          ticketHolderName: data.ticketHolderName,
          ticketHolderIdentification: phoneNumber,
          orderNumber: data.orderNumber,
          ticketType: typeOfTicket,
          bookingOrderDateTime: bookingDate
        });

        this.winnerForm.get('ticketNumber')?.disable();
        this.winnerForm.get('ticketType')?.disable();

        if (!this.isOnlineTicket) {
          this.winnerForm.get('ticketHolderName')?.enable();
          this.winnerForm.get('ticketHolderIdentification')?.enable();
        }

        this.messageService.add({ severity: 'success', summary: 'Valid Ticket', detail: 'Ticket is valid' });
      },
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Invalid Ticket',
          detail: error?.error?.title || 'Ticket ID not found'
        });
        this.isTicketValidated = false;
      }
    });
  }

  get isOnlineTicket(): boolean {
    const ticketType = this.winnerForm.get('ticketType')?.value;
    return ticketType === 'Online' || ticketType === 'User';
  }

  saveWinner() {
    if (!this.winnerForm.valid) return;
    const winnerData = this.winnerForm.getRawValue();
    winnerData.eventLongId = this.eventId;
    winnerData.eventPublicId = this.eventPublicId;
    if (winnerData.ticketHolderIdentification) {
      winnerData.ticketHolderIdentification = '+880' + winnerData.ticketHolderIdentification;
    }
    winnerData.bookingOrderDateTime = winnerData.bookingOrderDateTime ? new Date(winnerData.bookingOrderDateTime).toISOString() : null;
    if (winnerData.ticketType === 'Online') {
      winnerData.ticketType = 'User';
    }
    this.raffleDrawWinnerService.addWinner(winnerData).subscribe({
      next: () => {
        this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Winner saved successfully' });
        this.fetchWinners();
        this.showWinnerModal = false;
      },
      error: () => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to save winner' });
      }
    });
  }

  closeModal() {
    this.showWinnerModal = false;
    this.winnerForm.reset();
  }
}
