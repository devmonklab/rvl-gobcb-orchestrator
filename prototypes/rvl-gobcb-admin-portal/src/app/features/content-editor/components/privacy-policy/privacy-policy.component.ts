import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MessageService, MenuItem, ConfirmationService } from 'primeng/api';
import { ContentEditorService } from '../../services/content-editor.service';
import { MediaDataManagerService } from '../../../media-configuration/services/media-data-manager.service';
import { MediaConfigurationService } from '../../../media-configuration/services/media-configuration.service';
import { MediaConfigurationPageType } from '../../../media-configuration/models/media-configuration-type';
import { Subject, takeUntil } from 'rxjs';

@Component({
  selector: 'app-privacy-policy',
  standalone: false,
  templateUrl: './privacy-policy.component.html',
  styleUrls: ['./privacy-policy.component.scss']
})
export class PrivacyPolicyComponent implements OnInit, OnDestroy {
  privacyForm: FormGroup;
  isLoading: boolean = false;
  isEditMode: boolean = false;
  existingId: number | null = null;
  private destroy$ = new Subject<void>();
  navigationItems: MenuItem[] = [];
  activeItem: MenuItem = {};

  constructor(
    private fb: FormBuilder,
    private messageService: MessageService,
    private contentEditorService: ContentEditorService,
    private mediaDataManager: MediaDataManagerService,
    private mediaConfigurationService: MediaConfigurationService,
    private readonly confirmationService: ConfirmationService
  ) {
    this.privacyForm = this.fb.group({
      title: ['Privacy Policy', Validators.required],
      content: ['', Validators.required],
      isPublished: [true]
    });
  }

  ngOnInit(): void {
    this.initNavigation();
    this.loadExistingContent();
  }

  initNavigation(): void {
    this.navigationItems = [
      { 
        label: 'Terms & Conditions', 
        routerLink: '/content-editor/terms-conditions',
      },
      { 
        label: 'FAQ', 
        routerLink: '/content-editor/faq',
      },
      { 
        label: 'Privacy Policy', 
        routerLink: '/content-editor/privacy-policy',
      },
      { 
        label: 'Notice', 
        routerLink: '/content-editor/notice',
      },
      // { 
      //   label: 'Ticket Pricing', 
      //   routerLink: '/content-editor/ticket-pricing',
      // }
    ];
    this.activeItem = this.navigationItems[2];
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }


  loadExistingContent(): void {
    this.mediaDataManager.getLoadingState()
      .pipe(takeUntil(this.destroy$))
      .subscribe(loading => {
        this.isLoading = loading;
      });

    this.mediaDataManager.getDataByType(MediaConfigurationPageType.PrivacyPolicy)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (data: any[]) => {
          if (data && data.length > 0) {
            const privacyData = data[0];
            this.isEditMode = true;
            this.existingId = privacyData.id;
            this.privacyForm.patchValue({
              title: privacyData.title || 'Privacy Policy',
              content: privacyData.description || '',
              isPublished: privacyData.isPublished
            });
          }
          this.isLoading = false;
        },
        error: () => {
          this.isLoading = false;
        }
      });
  }

  save(): void {
    if (this.privacyForm.valid) {
      const formValue = this.privacyForm.value;
      const payload = {
        title: formValue.title,
        description: formValue.content,
        type: MediaConfigurationPageType.PrivacyPolicy,
        displayOrder: 0,
        isPublished: formValue.isPublished
      };

      const isUpdate = this.isEditMode && this.existingId;
      const confirmMessage = isUpdate
        ? 'Are you sure you want to update the Privacy Policy?'
        : 'Are you sure you want to save the Privacy Policy?';
      const confirmHeader = isUpdate ? 'Update Confirmation' : 'Save Confirmation';

      this.confirmationService.confirm({
        message: confirmMessage,
        header: confirmHeader,
        icon: 'pi pi-info-circle',
        acceptButtonStyleClass: "p-button-text",
        rejectButtonStyleClass: "p-button-text",
        acceptIcon: "none",
        rejectIcon: "none",
        accept: () => {
          this.isLoading = true;

          if (isUpdate) {
            this.mediaConfigurationService.updateLandingPageImage(this.existingId!, this.createFormData(payload)).subscribe({
              next: () => {
                this.messageService.add({
                  severity: 'success',
                  summary: 'Success',
                  detail: 'Privacy Policy updated successfully'
                });
                this.mediaDataManager.refreshData().subscribe();
                this.isLoading = false;
              },
              error: (err) => {
                this.messageService.add({
                  severity: 'error',
                  summary: 'Error',
                  detail: err?.error?.title || 'Failed to update Privacy Policy'
                });
                this.isLoading = false;
              }
            });
          } else {
            this.mediaConfigurationService.createLandingPageImage(this.createFormData(payload)).subscribe({
              next: (response) => {
                this.isEditMode = true;
                this.existingId = response.id;
                this.messageService.add({
                  severity: 'success',
                  summary: 'Success',
                  detail: 'Privacy Policy created successfully'
                });
                this.mediaDataManager.refreshData().subscribe();
                this.isLoading = false;
              },
              error: (err) => {
                this.messageService.add({
                  severity: 'error',
                  summary: 'Error',
                  detail: err?.error?.title || 'Failed to create Privacy Policy'
                });
                this.isLoading = false;
              }
            });
          }
        },
        reject: () => {
        }
      });
    }
  }

  private createFormData(payload: any): FormData {
    const formData = new FormData();
    formData.append('title', payload.title || '');
    formData.append('description', payload.description || '');
    formData.append('type', payload.type);
    formData.append('displayOrder', payload.displayOrder.toString());
    formData.append('isPublished', payload.isPublished.toString());
    return formData;
  }

}