import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ConfirmationService, MessageService, MenuItem } from 'primeng/api';
import { Router } from '@angular/router';
import { ContentEditorService } from '../../services/content-editor.service';
import { MediaDataManagerService } from '../../../media-configuration/services/media-data-manager.service';
import { MediaConfigurationService } from '../../../media-configuration/services/media-configuration.service';
import { MediaConfigurationPageType } from '../../../media-configuration/models/media-configuration-type';
import { Subject, takeUntil } from 'rxjs';

@Component({
  selector: 'app-terms-conditions',
  standalone: false,
  templateUrl: './terms-conditions.component.html',
  styleUrls: ['./terms-conditions.component.scss']
})
export class TermsConditionsComponent implements OnInit, OnDestroy {
  termsForm: FormGroup;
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
    private readonly confirmationService: ConfirmationService,
    private router: Router
  ) {
    this.termsForm = this.fb.group({
      title: ['Terms & Conditions', Validators.required],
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
    this.activeItem = this.navigationItems[0];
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

    this.mediaDataManager.getDataByType(MediaConfigurationPageType.TermsConditions)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (data: any[]) => {
          if (data && data.length > 0) {
            const termsData = data[0];
            this.isEditMode = true;
            this.existingId = termsData.id;
            this.termsForm.patchValue({
              title: termsData.title || 'Terms & Conditions',
              content: termsData.description || '',
              isPublished: termsData.isPublished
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
    if (this.termsForm.valid) {
      const formValue = this.termsForm.value;
      const payload = {
        title: formValue.title,
        description: formValue.content,
        type: MediaConfigurationPageType.TermsConditions,
        displayOrder: 0,
        isPublished: formValue.isPublished
      };

      const isUpdate = this.isEditMode && this.existingId;
      const confirmMessage = isUpdate
        ? 'Are you sure you want to update the Terms & Conditions?'
        : 'Are you sure you want to save the Terms & Conditions?';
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
                  detail: 'Terms & Conditions updated successfully'
                });
                this.mediaDataManager.refreshData().subscribe();
                this.isLoading = false;
              },
              error: (err) => {
                this.messageService.add({
                  severity: 'error',
                  summary: 'Error',
                  detail: err?.error?.title || 'Failed to update Terms & Conditions'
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
                  detail: 'Terms & Conditions created successfully'
                });
                this.mediaDataManager.refreshData().subscribe();
                this.isLoading = false;
              },
              error: () => {
                this.messageService.add({
                  severity: 'error',
                  summary: 'Error',
                  detail: 'Failed to create Terms & Conditions'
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