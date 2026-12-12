import { Component, OnInit } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService, MenuItem } from 'primeng/api';
import { Location } from '@angular/common';
import { ContentEditorService } from '../../../services/content-editor.service';
import { CanComponentDeactivate } from '../../../../../shared/models/unsave-changes';
import { Observable } from 'rxjs';

@Component({
  selector: 'app-create-ticket-pricing',
  standalone: false,
  templateUrl: './create-ticket-pricing.component.html',
  styleUrls: ['./create-ticket-pricing.component.scss']
})
export class CreateTicketPricingComponent implements OnInit, CanComponentDeactivate {
  ticketPricingForm: FormGroup;
  isEditMode: boolean = false;
  ticketPricingId: number | null = null;
  initialFormValues: any;
  hasUpdated: boolean = false;
  navigationItems: MenuItem[] = [];
  activeItem: MenuItem = {};

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private location: Location,
    private messageService: MessageService,
    private contentEditorService: ContentEditorService,
    private readonly confirmationService: ConfirmationService
  ) {
    this.ticketPricingForm = this.fb.group({
      programName: ['', Validators.required],
      venueName: ['', Validators.required],
      isPublished: [true],
      attributes: this.fb.array([])
    });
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
    this.activeItem = this.navigationItems[4];
  }

  ngOnInit(): void {
    this.initNavigation();
    const currentUrl = this.router.url;
    this.isEditMode = currentUrl.includes('/edit');

    if (this.isEditMode) {
      this.route.queryParams.subscribe(queryParams => {
        const idFromQuery = queryParams['id'];
        if (idFromQuery) {
          this.ticketPricingId = parseInt(idFromQuery, 10);
          this.loadExistingData(this.ticketPricingId);
        }
      });
    }

    this.route.params.subscribe(params => {
      const idFromParams = params['id'];
      if (idFromParams && !this.ticketPricingId) {
        this.ticketPricingId = parseInt(idFromParams, 10);
        this.isEditMode = true;
        this.loadExistingData(this.ticketPricingId);
      }
    });
    if (this.attributes.length === 0) {
      this.addAttribute();
    }

    this.initialFormValues = this.deepCopy(this.ticketPricingForm.value);
  }

  get attributes(): FormArray {
    return this.ticketPricingForm.get('attributes') as FormArray;
  }

  addAttribute(): void {
    this.attributes.push(this.fb.group({
      galleryName: ['', Validators.required],
      price: ['', [Validators.required, Validators.min(1)]]
    }));
  }

  removeAttribute(index: number): void {
    if (this.attributes.length <= 1) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Cannot Delete',
        detail: 'At least one gallery must be present.'
      });
      return;
    }

    this.confirmationService.confirm({
      message: 'Are you sure you want to delete this gallery?',
      header: 'Delete Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: "p-button-danger p-button-text",
      rejectButtonStyleClass: "p-button-text p-button-text",
      acceptIcon: "none",
      rejectIcon: "none",
      accept: () => {
        this.attributes.removeAt(index);
        this.messageService.add({
          severity: 'success',
          summary: 'Gallery Deleted',
          detail: 'The gallery has been successfully deleted.'
        });
      },
      reject: () => {}
    });
  }

  save(): void {
    if (this.isEditMode && !this.hasUnsavedChanges()) {
      this.messageService.add({
        severity: 'info',
        summary: 'No Changes',
        detail: 'No changes have been made to save.'
      });
      return;
    }

    if (this.ticketPricingForm.valid) {
      const actionText = this.isEditMode ? 'update' : 'create';
      const titleText = this.isEditMode ? 'Update' : 'Create';
      
      this.confirmationService.confirm({
        message: `Are you sure you want to ${actionText} this ticket pricing?`,
        header: `${titleText} Confirmation`,
        icon: 'pi pi-check-circle',
        acceptButtonStyleClass: 'p-button-success p-button-text',
        rejectButtonStyleClass: 'p-button-text p-button-text',
        acceptIcon: 'none',
        rejectIcon: 'none',
        accept: () => {
          this.performSave();
        },
        reject: () => {
        }
      });
    } else {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Form is invalid. Please check the inputs.'
      });
    }
  }

  performSave(): void {
    const formValue = this.ticketPricingForm.value;
    const payload = {
      programName: formValue.programName,
      venueName: formValue.venueName,
      isPublished: formValue.isPublished,
      attributes: formValue.attributes.map((attr: any) => ({
        attributeName: attr.galleryName,
        attributePrice: attr.price
      }))
    };

    if (this.isEditMode && this.ticketPricingId !== null) {
      this.contentEditorService.updateTicketPricing(this.ticketPricingId, payload).subscribe({
        next: response => {
          this.messageService.add({
            severity: 'success',
            summary: 'Ticket Pricing Updated',
            detail: 'Successfully updated the ticket pricing.'
          });
          this.hasUpdated = true;
          this.redirectAfterSave();
        },
        error: err => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.error?.title || 'Update failed.'
          });
        }
      });
    } else {
      this.contentEditorService.createTicketPricing(payload).subscribe({
        next: response => {
          this.messageService.add({
            severity: 'success',
            summary: 'Ticket Pricing Created',
            detail: 'Successfully created the ticket pricing.'
          });
          this.hasUpdated = true;
          this.redirectAfterSave();
        },
        error: err => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.error?.title || 'Creation failed.'
          });
        }
      });
    }
  }

  cancel(): void {
    if (this.isEditMode && this.hasUnsavedChanges()) {
      this.confirmationService.confirm({
        message: 'Do you want to restore the form to original values?',
        header: 'Restore Form',
        icon: 'pi pi-refresh',
        acceptButtonStyleClass: 'p-button-success p-button-text',
        rejectButtonStyleClass: 'p-button-text p-button-text',
        acceptIcon: 'none',
        rejectIcon: 'none',
        acceptLabel: 'Restore',
        rejectLabel: 'Keep Changes',
        accept: () => {
          this.restoreInitialValues();
          this.messageService.add({
            severity: 'success',
            summary: 'Restored',
            detail: 'Form has been restored to original values.'
          });
        },
        reject: () => {
        }
      });
    } else {
      this.router.navigate(['/content-editor/ticket-pricing']);
    }
  }

  loadExistingData(id: number): void {
    this.contentEditorService.getTicketPricingById(id).subscribe({
      next: data => {
        this.ticketPricingForm.patchValue({
          programName: data.programName,
          venueName: data.venueName,
          isPublished: data.isPublished
        });
        while (this.attributes.length !== 0) {
          this.attributes.removeAt(0);
        }

        if (data.attributes && data.attributes.length > 0) {
          data.attributes.forEach((attr: any) => {
            this.attributes.push(this.fb.group({
              galleryName: [attr.attributeName || '', Validators.required],
              price: [attr.attributePrice || '', [Validators.required, Validators.min(1)]]
            }));
          });
        } else {
          this.addAttribute();
        }

        setTimeout(() => {
          this.initialFormValues = this.deepCopy(this.ticketPricingForm.value);
        }, 100);
      },
      error: err => {
        this.messageService.add({
          severity: 'error',
          summary: 'Load Error',
          detail: 'Failed to load existing data.'
        });
      }
    });
  }

  redirectAfterSave(): void {
    this.router.navigate(['/content-editor/ticket-pricing']);
  }

  hasUnsavedChanges(): boolean {
    if (!this.isEditMode || this.hasUpdated) {
      return false;
    }
    return JSON.stringify(this.ticketPricingForm.value) !== JSON.stringify(this.initialFormValues);
  }

  confirmDiscardChanges(): Observable<boolean> | Promise<boolean> | boolean {
    return new Promise((resolve) => {
      this.confirmationService.confirm({
        message: 'You have unsaved changes. Are you sure you want to leave without saving?',
        header: 'Unsaved Changes',
        icon: 'pi pi-exclamation-triangle',
        acceptButtonStyleClass: 'p-button-danger p-button-text',
        rejectButtonStyleClass: 'p-button-text p-button-text',
        acceptIcon: 'none',
        rejectIcon: 'none',
        accept: () => resolve(true),
        reject: () => resolve(false)
      });
    });
  }

  private deepCopy(obj: any): any {
    return JSON.parse(JSON.stringify(obj));
  }

  private restoreInitialValues(): void {
    if (this.initialFormValues) {
      while (this.attributes.length !== 0) {
        this.attributes.removeAt(0);
      }

      this.ticketPricingForm.patchValue({
        programName: this.initialFormValues.programName,
        venueName: this.initialFormValues.venueName,
        isPublished: this.initialFormValues.isPublished
      });

      if (this.initialFormValues.attributes && this.initialFormValues.attributes.length > 0) {
        this.initialFormValues.attributes.forEach((attr: any) => {
          this.attributes.push(this.fb.group({
            galleryName: [attr.galleryName || '', Validators.required],
            price: [attr.price || '', [Validators.required, Validators.min(1)]]
          }));
        });
      } else {
        this.addAttribute();
      }
    }
  }
}