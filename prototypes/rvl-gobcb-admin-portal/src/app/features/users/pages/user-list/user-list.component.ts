import { Component } from '@angular/core';
import { Table } from 'primeng/table';
import { QueryModel } from '../../../../shared/models/query.model';
import { AbstractControl, FormControl, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { confirmPasswordValidator } from '../../../../shared/validators/confirm-password.validator';
import { ConfirmationService, LazyLoadMeta, MenuItem, MessageService } from 'primeng/api';
import { UserService } from '../../services/user.service';
import { ProgramSettingsService } from '../../../program-settings/services/program-settings.service';
import { Router } from '@angular/router';
import { CommonService } from '../../../../shared/services/common.service';
import { Program } from '../../../program-management/models/program.model';

@Component({
  selector: 'app-user-list',
  standalone: false,
  templateUrl: './user-list.component.html',
  styleUrl: './user-list.component.scss'
})

export class UserListComponent {
  totalSize: number = 0;
  queryModel: QueryModel = new QueryModel(0, 10);
  userVisibleForm: boolean = false;
  setPasswordVisibleForm: boolean = false;
  userForm: FormGroup | any;
  setPasswordForm: FormGroup | any;
  currentRequestData: any;
  items!: MenuItem[];
  editForm: boolean = false;
  userList: any = [];
  newUser: any = {};
  rows: number = 5;
  first2: number = 0;
  options = [
    { label: '10', value: 10 },
    { label: '50', value: 50 },
    { label: '100', value: 100 },
  ];

  roles = [
    { label: 'Super Admin', value: 'admin'},
    { label: 'Customer Support Admin', value: 'customer_support' },
    { label: 'Ticket Manager', value: 'ticket_manager' },
    { label: 'Event Manager', value: 'event_manager' },
    { label: 'BCB Personnel', value: 'ticket_operator' }
  ];

  programs: Program[] = [];

  isSuperAdmin(): boolean {
    const selectedRoles = this.userForm.get('roles').value;
    return selectedRoles?.includes('admin');
  }

  shouldShowProgramError(): boolean {
    if (this.isSuperAdmin()) {
      return false;
    }
    const programs = this.userForm.get('programs').value;
    return this.userForm.get('programs').touched && (!programs || programs.length === 0);
  }

  updateProgramValidation() {
    const programsControl = this.userForm.get('programs');
    if (this.isSuperAdmin()) {
      programsControl.clearValidators();
      programsControl.setValue([]);
    } else {
      programsControl.setValidators([Validators.required]);
    }
    programsControl.updateValueAndValidity();
  }

  constructor(
    private readonly messageService: MessageService,
    private readonly confirmationService: ConfirmationService,
    private readonly userService: UserService,
    private readonly router: Router,
    private readonly commonService: CommonService,
    private readonly programSettingsService: ProgramSettingsService
  ) { }

  ngOnInit() {
    this.userForm = new FormGroup({
      userId: new FormControl(''),
      name: new FormControl('', [Validators.required]),
      email: new FormControl('', [Validators.required, this.emailValidator]),
      roles: new FormControl([], [Validators.required]),
      programs: new FormControl([], []),
      phone: new FormControl('', [Validators.required, Validators.pattern(/^\d{10}$/)]),
      isActive: new FormControl(true)
    }, { validators: confirmPasswordValidator });

    // Subscribe to roles changes to update program validation
    this.userForm.get('roles').valueChanges.subscribe(() => {
      this.updateProgramValidation();
    });

    this.setPasswordForm = new FormGroup({
      password: new FormControl('', [Validators.required, Validators.minLength(8)]),
      confirmPassword: new FormControl('')
    },
      { validators: confirmPasswordValidator }
    );
    this.loadData();
  }

  preventLeadingWhitespace(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.value.startsWith(' ')) {
      input.value = input.value.trimStart();
      this.userForm.get('name')?.setValue(input.value);
    }
  }

  emailValidator(control: AbstractControl): ValidationErrors | null {
    const emailRegex = /^[^.]([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{1,})[^.]$/;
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
    this.userForm.get(controlName)?.setValue(cleanedData);
  }

  menuInit() {
    this.items = [
      {
        items: [
          {
            label: this.currentRequestData.isActive ? 'Disable User' : 'Enable User',
            command: () => {
              if (this.currentRequestData.isActive) {
                this.disableUser(this.currentRequestData.userId);
              }
              else {
                this.enableUser(this.currentRequestData.userId);
              }

            }
          },
          {
            label: 'Set Password',
            command: () => {
              this.openSetPasswordDialog();
            }
          },
          {
            label: 'Update User',
            command: () => {
              this.clearForm();
              this.editForm = true;
              this.updateForm();
            }
          }
        ]
      }
    ];
  }

  loadData() {
    this.userService.getUsers().subscribe({
      next: (res: any) => {
        this.userList = res.items;
        this.totalSize = res.totalCount;
      },
      error: (err: any) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err.error.responseMessage
        });
      }
    });

    this.programSettingsService.getAllPrograms().subscribe({
      next: (res: any) => {
        this.programs = res.sort((a: Program, b: Program) => b.id - a.id);
      },
      error: (err: any) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load programs'
        });
      }
    });
  }

  loadTableData(event: LazyLoadMeta) {
    this.queryModel = {
      ...this.commonService.getPaginationQuery(event, this.queryModel),
    };
    this.getUsers();
  }

  onGlobalFilter(table: Table, event: Event) {
    table.filterGlobal((event.target as HTMLInputElement).value?.trim(), 'contains');
  }

  disableUser(userId: string) {
    this.confirmationService.confirm({
      message: 'Are you sure you want to disable the user?',
      header: 'Disable Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: "p-button-danger p-button-text",
      rejectButtonStyleClass: "p-button-text p-button-text",
      acceptIcon: "none",
      rejectIcon: "none",

      accept: () => {
        this.userService.disableUser(userId).subscribe({
          next: (res: any) => {
            this.reloadCurrentPage();
            this.messageService.add({ severity: 'info', summary: 'Confirmed', detail: 'Disabled the user' });
            this.loadData();
          },
          error: (err) => {
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title});
          }
        });

      },
      reject: () => {
      }
    });
  }

  enableUser(userId: string) {

    this.confirmationService.confirm({
      message: 'Are you sure you want to Enable the user?',
      header: 'Enable Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: "p-button-danger p-button-text",
      rejectButtonStyleClass: "p-button-text p-button-text",
      acceptIcon: "none",
      rejectIcon: "none",

      accept: () => {
        this.userService.enableUser(userId).subscribe({
          next: (res: any) => {
            this.getUsers();
            this.messageService.add({ severity: 'info', summary: 'Confirmed', detail: 'Enabled the user' });
            this.loadData();
          },
          error: (err) => {
            this.messageService.add({ severity: 'error',  summary: 'Error', detail: err?.error?.title });
          }
        });

      },
      reject: () => {
      }
    });
  }

  openSetPasswordDialog() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to set the password for the user?',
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
            this.userService.setUserPassword(this.currentRequestData.userId,payload).subscribe({
                next: (res: any) => {
                    this.messageService.add({
                        severity: 'info',
                        summary: 'Confirmed',
                        detail: 'Password has been successfully set and sent.'
                    });
                },
                error: (err) => {
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: err?.error?.title
                    });
                }
            });
        },
        reject: () => {
        },
    });
  }


  getUsers() {

    this.userService.getUsers().subscribe({
      next: (res: any) => {
        this.userList = res.items;
      },
      error: (err: any) => {
        this.messageService.add({ severity: 'error',  summary: 'Error', detail: err?.error?.title});
      }
    });
  }

  addUser() {
    let payload = { ...this.userForm?.value };

    if(payload.name){
      payload.name = payload.name.trim();
    }

    if(payload.email){
      payload.email = payload.email.trim().toLowerCase();
    }

    if(payload.phone){
      payload.phone = `+880${this.userForm?.value.phone}`;
    }

    payload.role = this.userForm.value.roles.join(',');
    payload.programIds = this.userForm.value.programs?.join(',');

    if (this.currentRequestData?.userId != null) {
      this.userService.updateUser(this.currentRequestData?.userId, payload).subscribe({
        next: (res: any) => {
          this.messageService.add({
            severity: 'success',
            summary: 'User Updated',
            detail: 'The user has been successfully updated.'
          });

          setTimeout(()=>{
            this.reloadCurrentPage();
          },1500);
        },
        error: (err: any) => {
          this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
        }
      });
    }
    else {
      this.userService.addUser(payload).subscribe({
        next: (res: any) => {
          this.messageService.add({
            severity: 'success',
            summary: 'User Added',
            detail: 'The user has been successfully added.'
          });
          this.getUsers();
        },
        error: (err: any) => {
          this.messageService.add({ severity: 'error',  summary: 'Error', detail: err?.error?.title});
        }
      });
    }
    this.editForm = false;
  }

  reloadCurrentPage(): void {
    this.router.navigateByUrl('/', { skipLocationChange: true }).then(() => {
      this.router.navigate(['/users']);
    });
  }

  updateForm() {
    const phoneNumber= this.currentRequestData.phone?
        this.currentRequestData.phone.replace(/^\+880/,''):'';

    const selectedRoles = this.currentRequestData.role
    ? this.currentRequestData.role.split(',').map((r: string) => r.trim())
    : [];

    const selectedPrograms = this.currentRequestData.programIds
    ? this.currentRequestData.programIds.split(',').map((id: string) => Number(id.trim()))
    : [];

    this.userForm.patchValue({
      userId: this.currentRequestData.userId ?? '',
      name: this.currentRequestData.name ?? '',
      email: this.currentRequestData.email ?? '',
      phone: phoneNumber,
      isActive: this.currentRequestData.isActive ?? '',
      roles: selectedRoles,
      programs: selectedPrograms
    });
    this.userVisibleForm = true;
  }

  deleteUser() {

    this.confirmationService.confirm({
      message: 'Are you sure you want to delete the user?',
      header: 'Delete Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: "p-button-danger p-button-text",
      rejectButtonStyleClass: "p-button-text p-button-text",
      acceptIcon: "none",
      rejectIcon: "none",

      accept: () => {
        this.userService.deleteUser(this.currentRequestData.userId).subscribe({
          next: (res: any) => {
            this.getUsers();
            this.messageService.add({ severity: 'info', summary: 'Confirmed', detail: 'User Deleted' });
          },
          error: (err) => {
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
          }
        });
      },
      reject: () => {
      }
    });
  }

  clearForm() {
    this.editForm = false;
    this.userForm.reset({
      userId:'',
      name: '',
      email: '',
      phone: '',
      role: [],
      currentStatus: '',
      isActive: true,
      password: '',
      confirmPassword: ''
    });
  }

  showDialog() {
    this.userVisibleForm = true;
    this.currentRequestData = null;
    this.clearForm();
  }
  onPageChange(event: any) {
    this.queryModel.pageSize = event.rows;
    this.loadData();
  }

  formatRole(role: string | null): string {
  if (!role) return '';

  const rolesArray = role.split(',').map(r => r.trim().toLowerCase());

  const formatted = rolesArray.map(role => {
    switch (role) {
      case 'admin': return 'Super Admin';
      case 'customer_support': return 'Customer Support Admin';
      case 'ticket_manager': return 'Ticket Manager';
      case 'event_manager': return 'Event Manager';
      case 'ticket_operator': return 'BCB Personnel';
      default: return role;
    }
  });

  return formatted.join(', ');
}

}
