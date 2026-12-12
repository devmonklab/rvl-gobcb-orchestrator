import { Component, OnInit } from '@angular/core';
import { AbstractControl, FormBuilder, FormControl, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { QueryModel } from '../../../../shared/models/query.model';
import { Table } from 'primeng/table';
import { ConfirmationService, MessageService } from 'primeng/api';
import { NoticeService } from '../../services/notice.service';
import { Router } from '@angular/router';
import { ProgramSettingsService } from '../../services/program-settings.service';
import { IProgramSettings } from '../../models/program-settings.model';
import { Location } from '@angular/common';


@Component({
  selector: 'app-notice',
  standalone: false,
  templateUrl: './notice.component.html',
  styleUrl: './notice.component.scss'
})
export class NoticeComponent implements OnInit {
  currentRequestData: any;
  noticeList: any = [];
  queryModel: QueryModel = new QueryModel(0, 10);
  totalSize: number = 0;
  noticeVisibleForm: boolean = false;
  noticeForm!: FormGroup;
  editNotice: boolean = false;
  items: any[] = [];
  text: string | undefined;
  editIndex: number | null = null;
  editForm: boolean = false;
  programs: IProgramSettings[] = [];
  minStartDate: Date = new Date();
  minEndDate: Date = this.minStartDate;

  constructor(
    private readonly fb: FormBuilder,
    private readonly confirmationService: ConfirmationService,
    private readonly messageService: MessageService,
    private readonly noticeService: NoticeService,
    private readonly router: Router,
    private readonly settingsService: ProgramSettingsService,
    private readonly location: Location

  ) { }

  ngOnInit() {
    this.initializeForm();
    this.loadNotices();
  }

  initializeForm() {
    this.noticeForm = this.fb.group({
      id: [0],
      programId: [''],
      description: ['',[Validators.required, Validators.maxLength(260), this.noWhitespaceValidator]],
      startDateTime: ['', Validators.required],
      endDateTime: [{ value: '', disabled: true }, [Validators.required, this.validateEndDate.bind(this)]],
      isPublished: [false]
    });
    this.getPrograms();
  this.minStartDate = new Date();
  this.minEndDate = new Date(this.minStartDate.getTime());

  this.noticeForm.get('startDateTime')?.valueChanges.subscribe((startDate: Date) => {
    this.updateMinEndDate(startDate);
    if (startDate) {
      this.noticeForm.get('endDateTime')?.enable();
    } else {
      this.noticeForm.get('endDateTime')?.disable();
    }
  });
  }

  noWhitespaceValidator(control: AbstractControl): ValidationErrors | null {
  const value = control.value || '';
  const strippedValue = value.replace(/<[^>]*>/g, '');
  const isWhitespace = strippedValue.trim().length === 0;
  const isValid = !isWhitespace;
  return isValid ? null : { whitespace: true };
  }

  getPrograms() {
    this.settingsService.getAllPrograms().subscribe({
      next: (data: any) => {
        this.programs = data;
        if (this.programs.length > 0) {
          const defaultProgramId = this.programs[0].id;
          this.noticeForm.patchValue({ programId: defaultProgramId });
        } else {
          console.warn('No programs available.');
        }
      },
      error: (err) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load programs. Please check the backend API.',
        });
      }
    });
  }

  validateEndDate(control: FormControl): { [key: string]: boolean } | null {
    const startDateTime = this.noticeForm?.get('startDateTime')?.value;
    const endDateTime = control.value;
    if (startDateTime && endDateTime) {
      const start = new Date(startDateTime);
      const end = new Date(endDateTime);
      if (end <= start) {
        return { endDateInvalid: true };
      }
    }
    return null;
  }

  updateMinEndDate(startDate: Date | null) {
    if (startDate) {
      this.minEndDate = new Date(startDate);
    } else {
      this.minEndDate = new Date(this.minStartDate.getTime());
    }
  }

  loadNotices() {
    this.noticeService.getAllNotice().subscribe({
      next: (res: any) => {
        this.noticeList = res;
        this.totalSize = res.length;
      },
      error: (err: any) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.title || 'Failed.' });
      }
    });
  }

  viewNoticeDetails(noticeInfo: any) {
    this.clearForm();
    this.editForm = true;
    this.currentRequestData = noticeInfo;
    this.noticeForm.patchValue({
      id: noticeInfo.id,
      programId: noticeInfo.programId,
      description: noticeInfo.description,
      startDateTime: new Date(noticeInfo.startDateTime),
      endDateTime: new Date(noticeInfo.endDateTime),
      isPublished: noticeInfo.isPublished
    });
    this.noticeVisibleForm = true;
  }

  onGlobalFilter(table: Table, event: Event) {
    table.filterGlobal((event.target as HTMLInputElement).value?.trim(), 'contains');
  }

  onSubmit() {
    const publishedNoticesCount = (this.noticeList || []).filter((notice: any) => notice?.isPublished === true).length;

    if (this.noticeForm.value.isPublished && publishedNoticesCount >= 10) {
      this.messageService.add({
        severity: 'error',
        summary: 'Publish Limit Exceeded',
        detail: 'You can only publish up to 10 notices at a time.'
      });
      return;
    }

    let payload = { ...this.noticeForm?.value };

    if (this.noticeForm.valid) {
      if (this.noticeForm.value.id > 0) {
        this.noticeService.updateNotice(this.currentRequestData.id, payload).subscribe({
          next: (res: any) => {
            this.messageService.add({
              severity: 'success',
              summary: 'Notice Updated',
              detail: 'The notice has been successfully updated.'
            });

            this.clearForm();
            this.reloadCurrentPage();
          },
          error: (err: any) => {
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.title || 'Failed' });
          }
        });
      }
      else {
        this.noticeService.addNotice(payload).subscribe({
          next: (res: any) => {
            this.messageService.add({
              severity: 'success',
              summary: 'Notice Created',
              detail: 'The notice has been successfully created.'
            });
            this.reloadCurrentPage();
            this.clearForm();
          },
          error: (err: any) => {
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.title || 'Failed.' });
          }
        });
      }
    }
    else {
      this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Something went wrong.' });
    }

  }

  clearForm() {
    this.noticeForm.reset({
      id: 0,
      programId: this.programs.length > 0 ? this.programs[0].id : '',
      description: '',
      startDateTime: '',
      endDateTime: '',
      isPublished: false
    });
    this.minStartDate = new Date();
    this.minEndDate = new Date(this.minStartDate.getTime());
    this.noticeForm.get('endDateTime')?.disable();
    this.noticeVisibleForm = false;
    this.editForm = false;
  }

  closeModal() {
    this.clearForm();
    this.noticeVisibleForm = false;
}


  deleteNotice(noticeId: number) {
    this.confirmationService.confirm({
      message: 'Are you sure you want to delete this notice?',
      header: 'Delete Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: "p-button-danger p-button-text",
      rejectButtonStyleClass: "p-button-text p-button-text",
      acceptIcon: "none",
      rejectIcon: "none",

      accept: () => {
        this.noticeService.deleteNotice(noticeId).subscribe({
          next: (res: any) => {
            this.messageService.add({
              severity: 'success',
              summary: 'Notice Deleted',
              detail: 'The notice has been successfully deleted.'
            });
            this.reloadCurrentPage();
          },
          error: (err: any) => {
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.detail });
          }
        });
      },
      reject: () => {
        this.messageService.add({ severity: 'error', summary: 'Rejected', detail: 'You have rejected the deletion.' });
      }
    });
  }


  showDialog() {
    this.clearForm();
    this.noticeVisibleForm = true;
  }

  convertToDateObject(dateTimeString: string): Date | null {
    const date = new Date(dateTimeString);
    return isNaN(date.getTime()) ? null : date;
  }

  reloadCurrentPage(): void {
    // this.router.navigateByUrl(this.router.url, { skipLocationChange: true }).then(() => {
    //   this.location.replaceState(this.router.url);
    //   window.location.reload();
    // });
    // Replaced hard reload with data refresh to improve user experience
    this.loadNotices();
  }
}
