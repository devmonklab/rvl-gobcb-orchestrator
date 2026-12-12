import { Component } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MediaConfigurationPageType } from '../../../models/media-configuration-type';
import { ActivatedRoute, Router } from '@angular/router';
import { MediaConfigurationService } from '../../../services/media-configuration.service';
import { MessageService } from 'primeng/api';
import { MediaDataManagerService } from '../../../services/media-data-manager.service';

@Component({
  selector: 'app-create-registration',
  standalone: false,
  templateUrl: './create-registration.component.html',
  styleUrl: './create-registration.component.scss'
})
export class CreateRegistrationComponent {
  landingForm: FormGroup;
  noImageAvailable: boolean = false;
  programList: any;
  landingPageId: any = 0;
  selectedImage: any;
  landingPageDetails: any;
  imageUrl: string = '';
  selectedSize: number = 2;
  minHeight: number = 920;
  minWidth: number = 710;
  componentKey: number = 0;
  isUpdateDisabled: boolean = true;
  originalFormData: any = {};
  originalImageUrl: string = '';

  landingPageType = [
    { label: 'Registration', value: MediaConfigurationPageType.Registration }
  ];
  constructor(
    private readonly fb: FormBuilder,
    private readonly activatedRoute: ActivatedRoute,
    private readonly mediaConfigurationService: MediaConfigurationService,
    private readonly messageService: MessageService,
    private readonly router: Router,
    private readonly mediaDataManager: MediaDataManagerService
  ) {
    this.landingForm = this.fb.group({
      id: [0],
      title: ['', [Validators.maxLength(40)]],
      description: ['', [Validators.maxLength(110)]],
      actionUrl: [''],
      type: [MediaConfigurationPageType.Registration, [Validators.required]],
      thumbnailFile: [''],
      displayOrder: ['', [Validators.required, this.displayOrderValidator.bind(this)]],
      isPublished: [false],
    });

    this.landingForm.valueChanges.subscribe(() => {
      this.checkForChanges();
    });
  }

  ngOnInit(): void {
    this.landingPageId = this.activatedRoute?.snapshot?.params['id'] ?? 0;

    if (this.landingPageId > 0) {
      this.getLandingPageById();
    } else {
      this.onDropdownChange({ value: MediaConfigurationPageType.Registration });
    }
  }

  displayOrderValidator(control: AbstractControl): { [key: string]: boolean } | null {
    const type = this.landingForm?.get('type')?.value;
    const displayOrder = control.value;

    if (type === MediaConfigurationPageType.Registration && (displayOrder < 1 || displayOrder > 5)) {
      return { invalidRegistrationOrder: true };
    }

    return null;
  }

  getLandingPageById() {
    this.mediaConfigurationService.getLandingPageById(this.landingPageId).subscribe({
      next: (response: any) => {
        this.landingPageDetails = response;
        this.formDataUpdate();
        this.setImageSize();
      },
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: error?.error.title,
        });
      },
    });
  }
  setImageSize() {
    this.selectedSize = 2;
    this.minHeight = 920;
    this.minWidth = 710;
  }
  onDropdownChange(event: any): void {
    const value = event.value;

    this.landingForm.patchValue({ displayOrder: null });
    this.landingForm.get('displayOrder')?.setErrors(null);
    this.landingForm.get('displayOrder')?.markAsPristine();
    this.landingForm.get('displayOrder')?.markAsUntouched();

    this.selectedImage = null;
    this.noImageAvailable = true;
    this.setImageSize();
    this.componentKey++;
  }
  formDataUpdate() {
    this.landingForm.patchValue({
      id: this.landingPageDetails?.id ?? '',
      title: this.landingPageDetails?.title ?? '',
      description: this.landingPageDetails?.description ?? '',
      actionUrl: this.landingPageDetails?.actionUrl ?? '',
      type: this.landingPageDetails?.type ?? '',
      displayOrder: this.landingPageDetails?.displayOrder ?? '',
      isPublished: this.landingPageDetails?.isPublished ?? '',
    });
    this.imageUrl = this.landingPageDetails?.imageUrl ?? '';

    this.originalFormData = { ...this.landingForm.value };
    this.originalImageUrl = this.imageUrl;
    this.isUpdateDisabled = true;
  }

  checkForChanges() {
    if (this.landingPageId === 0) return; 

    const currentFormData = this.landingForm.value;
    const formChanged = JSON.stringify(this.originalFormData) !== JSON.stringify(currentFormData);
    const imageChanged = this.selectedImage !== null || this.imageUrl !== this.originalImageUrl;
    this.isUpdateDisabled = !(formChanged || imageChanged);
  }

  submit() {
    const formData = new FormData();
    formData.append('title', this.landingForm.get('title')?.value);
    formData.append('description', this.landingForm.get('description')?.value);
    formData.append('actionUrl', this.landingForm.get('actionUrl')?.value);
    formData.append('type', this.landingForm.get('type')?.value);
    formData.append('displayOrder', this.landingForm.get('displayOrder')?.value);
    formData.append('isPublished', this.landingForm.get('isPublished')?.value);

    if (this.landingPageId == 0) {
      formData.append('imageFile', this.selectedImage);
    } else {
      if (this.selectedImage) {
        formData.append('imageFile', this.selectedImage);
      }
    }

    if (this.landingPageId == 0) {
      if (!this.selectedImage) {
        this.noImageAvailable = true;
      }
    }

    if (!this.noImageAvailable) {
      if (this.landingPageId == 0) {
        this.mediaConfigurationService.createLandingPageImage(formData).subscribe({
          next: (response: any) => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Registration Image created successfully!',
            });
            this.mediaDataManager.refreshData().subscribe();
            this.router.navigate(['/media-configuration'], { fragment: 'registration' });
          },
          error: (err) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.error?.title || 'Failed to create registration image.',
            });
          },
        });
      } else {
        this.mediaConfigurationService.updateLandingPageImage(this.landingPageId, formData).subscribe({
          next: (response: any) => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Registration image updated successfully!',
            });
            this.mediaDataManager.refreshData().subscribe();
            this.router.navigate(['/media-configuration'], { fragment: 'registration' });
          },
          error: (error) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: error?.error.title || 'Failed to update registration image.',
            });
          },
        });
      }
    } else {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Image required',
      });
    }
  }

  onImageSelected(file: File | null, id: number): void {
    if (file && id === 1) {
      this.selectedImage = file;
      this.noImageAvailable = false;
    }
    this.checkForChanges(); 
  }
}
