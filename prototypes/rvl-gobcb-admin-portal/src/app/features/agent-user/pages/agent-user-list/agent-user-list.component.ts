import { Component } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { ConfirmationService, MenuItem, MessageService } from 'primeng/api';
import { Table } from 'primeng/table';
import { AgentUserService } from '../../services/agent-user.service';
import { Router } from '@angular/router';
import { Location } from '@angular/common';


@Component({
  selector: 'app-agent-user-list',
  standalone: false,
  templateUrl: './agent-user-list.component.html',
  styleUrl: './agent-user-list.component.scss'
})
export class AgentUserListComponent {
  currentRequestData: any;
  agentUsers: any;
  items!: MenuItem[];
  totalSize: number = 10;
  agentUserForm: FormGroup;
  agentUserFormVisible: boolean = false;

  constructor(
    private readonly messageService: MessageService,
    private readonly confirmationService: ConfirmationService,
    private readonly agentUserService: AgentUserService,
    private readonly fb: FormBuilder,
    private readonly router: Router,
    private location: Location
  ) {
    this.agentUserForm = this.fb.group({
      userId: [null],
      name: [null, [Validators.required, Validators.maxLength(60), this.containsAlphabetic()]],
      phone: [null, [Validators.required, Validators.pattern(/^\d{10}$/)]],
      email: [null, [this.emailValidator]],
      companyName: [null, [Validators.required, Validators.maxLength(60), this.containsAlphabetic()]],
      companyBranch: [null, [Validators.required, Validators.maxLength(60), this.containsAlphabetic()]],
      branchLocation: [null, [Validators.required, Validators.maxLength(60), this.containsAlphabetic()]],
    });
  }

  ngOnInit() {
    this.fetchAgentUsers();
  }

  containsAlphabetic(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = control.value;
      if (!value || typeof value !== 'string') {
        return null;
      }

      const hasAlphabetic = /[a-zA-Z]/.test(value);

      return hasAlphabetic ? null : { containsAlphabetic: true };
    };
  }

  emailValidator(control: AbstractControl): ValidationErrors | null {
    const emailRegex = /^[^.]([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]+)[^.]$/;

    const value = control.value;

    if (!value || value.trim() === '') {
      return null;
    }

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
    this.agentUserForm.get(controlName)?.setValue(cleanedData);
  }


  menuInit() {
    this.items = [
      {
        items: [
          {
            label: this.currentRequestData.isActive ? 'Disable User' : 'Enable User',
            command: () => {
              if (this.currentRequestData.isActive) {
                this.disableAgentUser(this.currentRequestData.userId);
              } else {
                this.enableAgentUser(this.currentRequestData.userId);
              }
            },
          },
          {
            label: 'Set Password',
            command: () => {
              this.openSetPasswordDialog();
            },
          }
        ],
      },
    ];
  }

  disableAgentUser(userId: string) {
    this.confirmationService.confirm({
      message: 'Are you sure you want to disable the agent user?',
      header: 'Disable Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-danger p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',

      accept: () => {
        this.agentUserService.disableAgentUser(userId).subscribe({
          next: (res: any) => {
            this.reloadCurrentPage();
            this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Agent user successfully disabled!' });
          },
          error: (err: any) => {
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
          },
        });
      },
      reject: () => {
      }
    });
  }

  enableAgentUser(userId: string) {
    this.confirmationService.confirm({
      message: 'Are you sure you want to enable the agent user?',
      header: 'Enable Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-danger p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',

      accept: () => {
        this.agentUserService.enableAgentUser(userId).subscribe({
          next: (res: any) => {
            this.reloadCurrentPage();
            this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Agent user successfully enabled!' });
          },
          error: (err: any) => {
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
          },
        });
      },
      reject: () => {
      }
    });
  }

  openSetPasswordDialog() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to set password for the agent user?',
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
        this.agentUserService.setAgentUserPassword(this.currentRequestData.userId, payload).subscribe({
          next: (res: any) => {
            this.messageService.add({ severity: 'info', summary: 'Confirmed', detail: 'Password sent via SMS.' });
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

  fetchAgentUsers() {
    this.agentUserService.fetchAgentUsers().subscribe({
      next: (res: any) => {
        this.agentUsers = res.items;
      },
      error: (err: any) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
      },
    });
  }

  addAgentUser() {

    if (this.agentUserForm.invalid) {
      return;
    }

    const payload = {
      name: this.agentUserForm.value.name?.trim(),
      phone: '+880' + this.agentUserForm.value.phone?.trim(),
      email: this.agentUserForm.value.email?.trim().toLowerCase() ?? '',
      companyName: this.agentUserForm.value.companyName?.trim(),
      companyBranch: this.agentUserForm.value.companyBranch?.trim(),
      branchLocation: this.agentUserForm.value.branchLocation?.trim()
    };

    this.agentUserService.addAgentUser(payload).subscribe({
      next: (res: any) => {
        this.reloadCurrentPage();
        this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Agent user added successfully!' });
        setTimeout(() => {
          this.fetchAgentUsers();
        }, 0);
      },
      error: (err: any) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
      },
    });

    this.clearForm();
  }

  onGlobalFilter(table: Table, event: Event) {
    table.filterGlobal((event.target as HTMLInputElement).value?.trim(), 'contains');
  }

  reloadCurrentPage(): void {
    // this.router.navigateByUrl(this.router.url, { skipLocationChange: true }).then(() => {
    //   this.location.replaceState(this.router.url);
    //   window.location.reload();
    // });
    // Replaced hard reload with data refresh to improve user experience
    this.fetchAgentUsers();
  }

  clearForm() {
    this.agentUserForm.reset({
      name: null,
      email: null,
      phone: null,
      companyName: null,
      companyBranch: null,
      branchLocation: null,
    });
  }

  showDialog() {
    this.agentUserFormVisible = true;
    this.currentRequestData = '';
    this.clearForm();
  }

  preventLeadingSpace(event: any): void {
    const inputChar = event.key;
    if (event.target.selectionStart == 0 && inputChar == ' ') {
      event.preventDefault();
    }
  }

  preventSpace(event: any) {
    const inputChar = event.key;
    if (inputChar && inputChar == ' ') {
      event.preventDefault();
    }
  }

  preventInvalidPhoneNumber(event: any): void {
    const inputChar = event.key;
    if (inputChar && (inputChar < '0' || inputChar > '9')) {
      event.preventDefault();
    }

    if ((event.target.selectionStart == 0 && inputChar != '1')) {
      event.preventDefault();
    }
  }
}
