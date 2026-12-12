import { Component } from '@angular/core';
import { AbstractControl, FormBuilder, FormControl, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { Table } from 'primeng/table';
import { QueryModel } from '../../../../shared/models/query.model';
import { ConfirmationService, MenuItem, MessageService } from 'primeng/api';
import { UserRole } from '../../../users/models/user.model';
import { TicketCheckerService } from '../../services/ticket-checker.service';
import { Router } from '@angular/router';
import { confirmPasswordValidator } from '../../../../shared/validators/confirm-password.validator';

@Component({
  selector: 'app-ticket-checker',
  standalone: false,
  templateUrl: './ticket-checker.component.html',
  styleUrls: ['./ticket-checker.component.scss'],
})
export class TicketCheckerComponent {
  totalSize: number = 0;
  queryModel: QueryModel = new QueryModel(0, 10);
  ticketCheckerVisibleForm: boolean = false;
  ticketCheckerGatesVisibleForm: boolean = false;
  setPasswordVisibleForm: boolean = false;
  ticketCheckerForm: FormGroup | any;
  setPasswordForm: FormGroup | any;
  currentRequestData: any;
  items!: MenuItem[];
  editForm: boolean = false;
  ticketCheckerList: any = [];
  rolesList: any = [{ label: 'Ticket Checker', value: UserRole.TicketChecker }];
  selectedUserId: string = '';
  eventsGatesTitle: string = 'Ticket Checker Gates';

  constructor(
    private readonly messageService: MessageService,
    private readonly confirmationService: ConfirmationService,
    private readonly ticketCheckerService: TicketCheckerService,
    private readonly router: Router,
    private readonly fb: FormBuilder
  ) {}

  ngOnInit() {
    this.ticketCheckerForm = this.fb.group({
      userId: [''],
      name: ['', [Validators.required,Validators.maxLength(60), this.noWhitespaceValidator]],
      // email: ['', [Validators.required, this.emailValidator]],
      phone: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]],
      isActive: [true],
    });

    this.setPasswordForm = this.fb.group({
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: [''],
      },
      { validators: confirmPasswordValidator }
    );

    this.loadData();
  }

  noWhitespaceValidator(control: AbstractControl): ValidationErrors | null {
      const isWhitespace = (control.value || '').trim().length === 0;
      const isValid = !isWhitespace;
      return isValid ? null : { whitespace: true };
    }

    preventLeadingWhitespace(event: Event): void {
      const input = event.target as HTMLInputElement;
      if (input.value.startsWith(' ')) {
        input.value = input.value.trimStart(); 
        this.ticketCheckerForm.get('name')?.setValue(input.value); 
      }
    }
      
  emailValidator(control: AbstractControl): ValidationErrors | null {
      const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      const isValid = emailRegex.test(control.value);
      return isValid ? null : { email: true };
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
    const controlName = 'phone';
    this.ticketCheckerForm.get(controlName)?.setValue(cleanedData);
  }

  menuInit() {
    this.items = [
      {
        items: [
          {
            label: 'Assigned Gate',
            command: () => {
              this.selectedUserId = this.currentRequestData.userId;
              this.eventsGatesTitle = this.currentRequestData.name + "'s assigned gate list";
              this.ticketCheckerGatesVisibleForm = true;
            },
          },
          {
            label: this.currentRequestData.isActive ? 'Disable User' : 'Enable User',
            command: () => {
              if (this.currentRequestData.isActive) {
                this.disableTicketChecker(this.currentRequestData.userId);
              } else {
                this.enableTicketChecker(this.currentRequestData.userId);
              }
            },
          },
          {
            label: 'Set Password',
            command: () => {
              this.openSetPasswordDialog();
            },
          },
          {
            label: 'Update User',
            command: () => {
              this.clearForm();
              this.editForm = true;
              this.updateForm();
            }
          }       
        ],
      },
    ];
  }

  onGlobalFilter(table: Table, event: Event) {
    table.filterGlobal((event.target as HTMLInputElement).value?.trim(), 'contains');
  }

  disableTicketChecker(checkerId: string) {
    this.confirmationService.confirm({
      message: 'Are you sure you want to disable the user?',
      header: 'Disable Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-danger p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',

      accept: () => {
        this.ticketCheckerService.disableTicketChecker(checkerId).subscribe({
          next: (res: any) => {
            this.reloadCurrentPage();
            this.messageService.add({ severity: 'info', summary: 'Confirmed', detail: 'Disabled the user' });
          },
          error: (err) => {
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
          },
        });
      },
      reject: () => {},
    });
  }

  enableTicketChecker(checkerId: string) {
    this.confirmationService.confirm({
      message: 'Are you sure you want to Enable the user?',
      header: 'Enable Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-danger p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',

      accept: () => {
        this.ticketCheckerService.enableticketChecker(checkerId).subscribe({
          next: (res: any) => {
            this.reloadCurrentPage();
            this.messageService.add({ severity: 'info', summary: 'Confirmed', detail: 'Enabled the user' });
          },
          error: (err) => {
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
          },
        });
      },
      reject: () => {},
    });
  }

  openSetPasswordDialog() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to set password for the ticket checker?',
      header: 'Set Password Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-danger p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',

      accept: () => {
        let payload = {
          userId: this.currentRequestData.userId
        };
        this.ticketCheckerService.setTicketCheckerPassword(this.currentRequestData.userId, payload).subscribe({
          next: (res: any) => {
            this.messageService.add({ severity: 'info', summary: 'Confirmed', detail: 'Password sent to sms' });
          },
          error: (err) => {
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
          },
        });
      },
      reject: () => {
      },
    });
  }


  getTicketCheckers() {
    this.ticketCheckerService.getTicketCheckers().subscribe({
      next: (res: any) => {
        this.ticketCheckerList = res.items;
      },
      error: (err: any) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
      },
    });
  }

  addTicketChecker() {
    let payload:any = { 
      userId : this.ticketCheckerForm?.value.userId,
      name : this.ticketCheckerForm?.value.name,
    }; 

    if (this.currentRequestData?.userId != null) {
      this.ticketCheckerService.updateTicketChecker(this.currentRequestData?.userId, payload).subscribe({
        next: (res: any) => {
          this.messageService.add({
            severity: 'success',
            summary: 'User Updated',
            detail: 'The ticket checker has been successfully updated.',
          });
          this.reloadCurrentPage();
        },
        error: (err: any) => {
          this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
        },
      });
    } else {
      payload.phone = `+880${this.ticketCheckerForm?.value.phone}`;
      this.ticketCheckerService.addTicketChecker(payload).subscribe({
        next: (res: any) => {
          this.messageService.add({
            severity: 'success',
            summary: 'Ticket Checker Created',
            detail: 'The ticket checker has been successfully created.',
          });
          this.reloadCurrentPage();
        },
        error: (err) => {
          this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
        },
      });
    }
    this.editForm = false;
  }

  loadData() {
    this.getTicketCheckers();
  }

  reloadCurrentPage(): void {
    this.loadData();
  }

  updateForm() {
    const phoneNumber= this.currentRequestData.phone?.replace(/^\+880/,'') || '';
    this.ticketCheckerForm.patchValue({
      userId: this.currentRequestData.userId ?? '',
      name: this.currentRequestData.name ?? '',
      email: this.currentRequestData.email ?? '',
      phone: phoneNumber,
      isActive: this.currentRequestData.isActive ?? '',
    });
    this.ticketCheckerVisibleForm = true;
    this.ticketCheckerForm.get('password')?.clearValidators();
    this.ticketCheckerForm.get('password')?.updateValueAndValidity();
    this.editForm = true;
  }

  deleteUser() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to delete the user?',
      header: 'Delete Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-danger p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',

      accept: () => {
        this.ticketCheckerService.deleteTicketChecker(this.currentRequestData.userId).subscribe({
          next: (res: any) => {
            this.reloadCurrentPage();
            this.messageService.add({ severity: 'info', summary: 'Confirmed', detail: 'User Deleted' });
          },
          error: (err) => {
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
          },
        });
      },
      reject: () => {},
    });
  }

  clearForm() {
    this.editForm = false;
    this.ticketCheckerForm.reset({
      name: '',
      email: '',
      phone: '',
      isActive: true,
      password: '',
      confirmPassword: '',
    });
  }

  showDialog() {
    this.ticketCheckerVisibleForm = true;
    this.currentRequestData = '';
    this.clearForm();
  }
}
