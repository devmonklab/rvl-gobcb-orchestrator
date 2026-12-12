import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, AbstractControl } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService, MenuItem } from 'primeng/api';
import { MediaConfigurationService } from '../../../../media-configuration/services/media-configuration.service';
import { MediaConfigurationPageType } from '../../../../media-configuration/models/media-configuration-type';
import { CanComponentDeactivate } from '../../../../../shared/models/unsave-changes';
import { Observable, Subject, takeUntil } from 'rxjs';
import { MediaDataManagerService } from '../../../../media-configuration/services/media-data-manager.service';

@Component({
  selector: 'app-create-notice',
  standalone: false,
  templateUrl: './create-notice.component.html',
  styleUrls: ['./create-notice.component.scss']
})
export class CreateNoticeComponent implements OnInit, CanComponentDeactivate {
  noticeForm: FormGroup;
  isEditMode: boolean = false;
  noticeId: number | null = null;
  loading: boolean = false;
  minStartDate: Date = new Date();
  minEndDate: Date = new Date();
  navigationItems: MenuItem[] = [];
  activeItem: MenuItem = {};
  noticeList: any[] = [];
  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private messageService: MessageService,
    private mediaConfigurationService: MediaConfigurationService,
    private mediaDataManager: MediaDataManagerService
  ) {
    this.noticeForm = this.fb.group({
      description: ['', [Validators.required]],
      startDateTime: [null, Validators.required],
      endDateTime: [null, Validators.required],
      displayOrder: ['', [Validators.required, this.displayOrderValidator.bind(this)]],
      isPublished: [false]
    });
  }

  ngOnInit(): void {
    this.initNavigation();
    this.loadNoticeList();
    this.route.queryParams.subscribe(params => {
      if (params['id']) {
        this.noticeId = +params['id'];
        this.isEditMode = true;
        this.loadNotice();
      }
    });

    this.setupDateValidation();
  }

  initNavigation(): void {
    this.navigationItems = [
      { 
        label: 'Terms & Conditions', 
        command: () => this.router.navigate(['/content-editor/terms-conditions'])
      },
      { 
        label: 'FAQ', 
        command: () => this.router.navigate(['/content-editor/faq'])
      },
      { 
        label: 'Privacy Policy', 
        command: () => this.router.navigate(['/content-editor/privacy-policy'])
      },
      { 
        label: 'Notice', 
        command: () => this.router.navigate(['/content-editor/notice'])
      },
      // { 
      //   label: 'Ticket Pricing', 
      //   command: () => this.router.navigate(['/content-editor/ticket-pricing'])
      // }
    ];
    this.activeItem = this.navigationItems[3];
  }

  setupDateValidation(): void {
    this.noticeForm.get('startDateTime')?.valueChanges.subscribe(startDate => {
      if (startDate) {
        this.minEndDate = new Date(startDate);
        this.noticeForm.get('endDateTime')?.updateValueAndValidity();
      }
    });
  }

  displayOrderValidator(control: AbstractControl): { [key: string]: boolean } | null {
    const displayOrder = control.value;

    if (displayOrder && (displayOrder < 1)) {
      return { invalidDisplayOrder: true };
    }

    return null;
  }

  descriptionValidator(control: AbstractControl): { [key: string]: any } | null {
    const value = control.value;
    if (!value) {
      return null;
    }

    const plainText = value.replace(/<[^>]*>/g, '').trim();
    const plainTextLength = plainText.length;

    const baseLimit = 260;

    const boldCount = (value.match(/<\/?strong>/g) || []).length / 2;
    const italicCount = (value.match(/<\/?em>/g) || []).length / 2;
    const underlineCount = (value.match(/<\/?u>/g) || []).length / 2;

    let allowedLimit = 267; 
    
    if(boldCount > 0 && italicCount > 0 && underlineCount > 0) {
      allowedLimit = Math.max(allowedLimit, 300);
    }
    else if(boldCount > 0 && italicCount > 0) {
      allowedLimit = Math.max(allowedLimit, 293);
    }
    else if(boldCount > 0 && underlineCount > 0) {
      allowedLimit = Math.max(allowedLimit, 291);
    }
    else if(italicCount > 0 && underlineCount > 0) {
      allowedLimit = Math.max(allowedLimit, 283);
    }
    else if (boldCount > 0) {
      allowedLimit = Math.max(allowedLimit, 284);
    }
    else if (italicCount > 0) {
      allowedLimit = Math.max(allowedLimit, 276);
    }
    else if (underlineCount > 0) {
      allowedLimit = Math.max(allowedLimit, 274);
    }

    if (value.length > allowedLimit) {
      return {
        maxlength: true,
        actualLength: value.length,
        allowedLength: allowedLimit,
        plainTextLength: plainTextLength
      };
    }

    if (plainTextLength > baseLimit) {
      return {
        maxlength: true,
        actualLength: value.length,
        allowedLength: allowedLimit,
        plainTextLength: plainTextLength
      };
    }

    return null;
  }

  loadNotice(): void {
    if (!this.noticeId) return;

    this.loading = true;
    this.mediaConfigurationService.getLandingPageById(this.noticeId).subscribe({
      next: (response: any) => {
        this.noticeForm.patchValue({
          description: response.description || '',
          startDateTime: response.startDateTime ? new Date(response.startDateTime) : null,
          endDateTime: response.endDateTime ? new Date(response.endDateTime) : null,
          displayOrder: response.displayOrder || '',
          isPublished: response.isPublished || false
        });
        this.loading = false;
      },
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: error?.error?.title || 'Failed to load notice'
        });
        this.loading = false;
      }
    });
  }

  onSubmit(): void {
    if (this.noticeForm.valid) {
      // Check if trying to publish when 10 are already published
      if (this.noticeForm.value.isPublished) {
        const publishedCount = this.noticeList.filter(n => n.isPublished && n.id !== this.noticeId).length;
        if (publishedCount >= 10) {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Can not publish more than 10 notices. Please unpublish an existing notice first.'
          });
          return;
        }
      }

      this.loading = true;
      const formData = this.createFormData();

      if (this.isEditMode && this.noticeId) {
        this.updateNotice(formData);
      } else {
        this.createNotice(formData);
      }
    } else {
      this.markFormGroupTouched();
    }
  }
  loadNoticeList(): void {
      // Subscribe to loading state
      this.mediaDataManager.getLoadingState()
        .pipe(takeUntil(this.destroy$))
        .subscribe(loading => {
        });
  
      // Subscribe to notice data
      this.mediaDataManager.getDataByType(MediaConfigurationPageType.Notice)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (data: any[]) => {
            this.noticeList = data || [];
          },
          error: () => {
            this.noticeList = [];
          }
        });
    }
  createNotice(formData: FormData): void {
    this.mediaConfigurationService.createLandingPageImage(formData).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Notice created successfully!'
        });
        this.mediaDataManager.refreshData().subscribe();
        this.router.navigate(['/content-editor/notice']);
      },
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: error?.error?.title || 'Failed to create notice'
        });
        this.loading = false;
      }
    });
  }

  updateNotice(formData: FormData): void {
    this.mediaConfigurationService.updateLandingPageImage(this.noticeId!, formData).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Notice updated successfully!'
        });
        this.mediaDataManager.refreshData().subscribe();
        this.router.navigate(['/content-editor/notice']);
      },
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: error?.error?.title || 'Failed to update notice'
        });
        this.loading = false;
      }
    });
  }

  createFormData(): FormData {
    const formValue = this.noticeForm.value;
    const formData = new FormData();
    const plainDescription = formValue.description
    ? formValue.description.trim()
    : '';

    formData.append('type', MediaConfigurationPageType.Notice.toString());
    formData.append('Description', plainDescription || '');
    formData.append('displayOrder', formValue.displayOrder.toString());
    
    if (formValue.startDateTime) {
      formData.append('startDateTime', new Date(formValue.startDateTime).toISOString());
    }
    if (formValue.endDateTime) {
      formData.append('endDateTime', new Date(formValue.endDateTime).toISOString());
    }
    formData.append('isPublished', formValue.isPublished.toString());

    return formData;
  }

  markFormGroupTouched(): void {
    Object.keys(this.noticeForm.controls).forEach(key => {
      this.noticeForm.get(key)?.markAsTouched();
    });
  }

  onCancel(): void {
    this.router.navigate(['/content-editor/notice']);
  }

  isFieldInvalid(fieldName: string): boolean {
    const field = this.noticeForm.get(fieldName);

    let startDateTime = new Date(this.noticeForm.get('startDateTime')?.value);
    startDateTime.setSeconds(0, 0);
    let endDateTime = new Date(this.noticeForm.get('endDateTime')?.value);
    endDateTime.setSeconds(0, 0);

    if (startDateTime.getTime() >= endDateTime.getTime()) {
      this.noticeForm.get('endDateTime')?.setErrors({
        noticeEndInvalid: 'End date and time must be later than the start date and time.'
      });
    } else {
      if (this.noticeForm.get('endDateTime')?.hasError('noticeEndInvalid')) {
        this.noticeForm.get('endDateTime')?.setErrors(null);
      }
    }
    return !!(field && field.invalid && (field.dirty || field.touched));
  }

  hasUnsavedChanges(): boolean {
    return this.noticeForm.dirty;
  }

  confirmDiscardChanges(): Observable<boolean> | Promise<boolean> | boolean {
    return true;
  }
}