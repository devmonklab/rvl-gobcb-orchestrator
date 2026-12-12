import { Component } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { LandingPageType } from '../../models/program-settings.model';
import { ActivatedRoute, Router } from '@angular/router';
import { ProgramSettingsService } from '../../services/program-settings.service';
import { MessageService } from 'primeng/api';

@Component({
  selector: 'app-landing-page-create',
  standalone: false,
  templateUrl: './landing-page-create.component.html',
  styleUrl: './landing-page-create.component.scss',
})
export class LandingPageCreateComponent {
  landingForm: FormGroup;
  noImageAvailable: boolean = false;
  noThumbnailImageAvailable: boolean = false;
  programList: any;
  labelSponsor = LandingPageType.Sponsor;
  landingPageId: any = 0;
  selectedImage: any;
  landingPageDetails: any;
  imageUrl: string = '';
  selectedSize: number = 2;
  minHeight: number = 380;
  minWidth: number = 1320;
  componentKey: number = 0;
  componentKeyThumb: number = 0;
  thumbnailUrl: string = '';

  landingPageType = [
    { label: 'Banner', value: LandingPageType.Banner },
    { label: 'Sponsor', value: LandingPageType.Sponsor },
    { label: 'Graffiti', value: LandingPageType.Graffiti },
    { label: 'Advertisement', value: LandingPageType.Advertisement },
  ];

  constructor(
    private readonly fb: FormBuilder,
    private readonly activatedRoute: ActivatedRoute,
    private readonly programSettingsService: ProgramSettingsService,
    private readonly messageService: MessageService,
    private readonly router: Router
  ) {
    this.landingForm = this.fb.group({
      id: [0],
      programId: [1, [Validators.required]],
      title: ['',[Validators.maxLength(40)]],
      description: ['',[Validators.maxLength(110)]],
      actionUrl: [''],
      type: [null, [Validators.required]],
      thumbnailFile: [''],
      displayOrder: ['', [Validators.required, this.displayOrderValidator.bind(this)]],
      isPublished: [false],
    });
  }

  ngOnInit(): void {
    this.landingPageId = this.activatedRoute?.snapshot?.params['id'] ?? 0;

    if (this.landingPageId > 0) {
      this.getLandingPageById();
    }
  }

  displayOrderValidator(control: AbstractControl): { [key: string]: boolean } | null {
    const type = this.landingForm?.get('type')?.value;
    const displayOrder = control.value;

    if (type === 'Banner' && (displayOrder < 1 || displayOrder > 6)) {
      return { invalidBannerOrder: true };
    }

    if (type === 'Graffiti' && (displayOrder < 1 || displayOrder > 4)) {
      return { invalidGraffitiOrder: true };
    }

    return null;
  }

  getLandingPageById() {
    this.programSettingsService.getLandingPageById(this.landingPageId).subscribe({
      next: (response: any) => {
        this.landingPageDetails = response;
        this.formDataUpdate();
        this.setImageSize(response.type);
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
  setImageSize(imageType: string) {
    switch (imageType) {
      case 'Banner':
        this.selectedSize = 2;
        this.minHeight = 380;
        this.minWidth = 1320;
        break;
      case 'Sponsor':
        this.selectedSize = 2;
        this.minHeight = 350;
        this.minWidth = 540;
        break;
      case 'Graffiti':
        this.selectedSize = 2;
        this.minHeight = 320;
        this.minWidth = 873;
        break;
      case 'Advertisement':
        this.selectedSize = 2;
        this.minHeight = 380;
        this.minWidth = 1320;
        break;
      default:
        break;
    }
  }
  onDropdownChange(event: any): void {
    const value = event.value;

    this.landingForm.patchValue({ displayOrder: null });
    this.landingForm.get('displayOrder')?.setErrors(null); 
    this.landingForm.get('displayOrder')?.markAsPristine();
    this.landingForm.get('displayOrder')?.markAsUntouched();

    if (value == 'Advertisement') this.landingForm.patchValue({ displayOrder: 1 });
    this.selectedImage = null;
    this.noImageAvailable = true;
    this.setImageSize(value);
    this.componentKey++;
    this.componentKeyThumb++;
  }
  formDataUpdate() {
    this.landingForm.patchValue({
      id: this.landingPageDetails?.id ?? '',
      programId: this.landingPageDetails?.programId ?? '',
      title: this.landingPageDetails?.title ?? '',
      description: this.landingPageDetails?.description ?? '',
      actionUrl: this.landingPageDetails?.actionUrl ?? '',
      type: this.landingPageDetails?.type ?? '',
      displayOrder: this.landingPageDetails?.displayOrder ?? '',
      isPublished: this.landingPageDetails?.isPublished ?? '',
    });
    this.imageUrl = this.landingPageDetails?.imageUrl ?? '';
    this.thumbnailUrl = this.landingPageDetails?.thumbnailUrl ?? '';
  }

  submit() {
    const formData = new FormData();
    formData.append('programId', this.landingForm.get('programId')?.value);
    formData.append('title', this.landingForm.get('title')?.value);
    formData.append('description', this.landingForm.get('description')?.value);
    formData.append('actionUrl', this.landingForm.get('actionUrl')?.value);
    formData.append('type', this.landingForm.get('type')?.value);
    formData.append('displayOrder', this.landingForm.get('displayOrder')?.value);
    formData.append('isPublished', this.landingForm.get('isPublished')?.value);
    formData.append('thumbnailFile', this.landingForm.get('thumbnailFile')?.value ?? '');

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
      if (this.landingForm.value.type == this.labelSponsor && !this.landingForm.get('thumbnailFile')?.value) {
        this.noThumbnailImageAvailable = true;
      }
    }

    if (!this.noImageAvailable && !this.noThumbnailImageAvailable) {
      if (this.landingPageId == 0) {
        this.programSettingsService.createLandingPageImage(formData).subscribe({
          next: (response: any) => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Landing page created successfully!',
            });
            this.router.navigate(['/settings/landing-page']);
          },
          error: (err) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.error?.title || 'Failed to create landing page.',
            });
          },
        });
      } else {
        this.programSettingsService.updateLandingPageImage(this.landingPageId, formData).subscribe({
          next: (response: any) => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Landing page updated successfully!',
            });
            this.router.navigate(['/settings/landing-page']);
          },
          error: (error) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: error?.error.title || 'Failed to update landing page.',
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
    } else if (file && id === 2) {
      this.landingForm.patchValue({
        thumbnailFile: file,
      });
      this.noThumbnailImageAvailable = false;
    }
  }
}
