import { Component } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MediaConfigurationPageType } from '../../../models/media-configuration-type';
import { ActivatedRoute, Router } from '@angular/router';
import { MediaConfigurationService } from '../../../services/media-configuration.service';
import { MessageService } from 'primeng/api';
import { MediaDataManagerService } from '../../../services/media-data-manager.service';

@Component({
  selector: 'app-create-graffiti-banner',
  standalone: false,
  templateUrl: './create-graffiti-banner.component.html',
  styleUrl: './create-graffiti-banner.component.scss'
})
export class CreateGraffitiBannerComponent {
        landingForm: FormGroup;
        noImageAvailable: boolean = false;
        landingPageId: any = 0;
        selectedImage: any;
        landingPageDetails: any;
        imageUrl: string = '';
        selectedSize: number = 2;
        minHeight: number = 320;
        minWidth: number = 873;
        componentKey: number = 0;
        isUpdateDisabled: boolean = true;
        originalFormData: any = {};
        originalImageUrl: string = '';
    
        landingPageType = [
            { label: 'Graffiti', value: MediaConfigurationPageType.Graffiti }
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
            actionUrl: [''],
            type: [MediaConfigurationPageType.Graffiti, [Validators.required]],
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
          }else {
            this.onDropdownChange({ value: MediaConfigurationPageType.Graffiti });
          }
        }
      
        displayOrderValidator(control: AbstractControl): { [key: string]: boolean } | null {
          const type = this.landingForm?.get('type')?.value;
          const displayOrder = control.value;
      
          if (type === MediaConfigurationPageType.Graffiti && (displayOrder < 1 || displayOrder > 6)) {
            return { invalidGraffitiOrder: true };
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
              this.minHeight = 320;
              this.minWidth = 873;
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
                    detail: 'Graffiti Banner created successfully!',
                  });
                  this.mediaDataManager.refreshData().subscribe();
                  this.router.navigate(['/media-configuration'], { fragment: 'graffiti-banner' });
                },
                error: (err) => {
                  this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: err?.error?.title || 'Failed to create graffiti banner.',
                  });
                },
              });
            } else {
              this.mediaConfigurationService.updateLandingPageImage(this.landingPageId, formData).subscribe({
                next: (response: any) => {
                  this.messageService.add({
                    severity: 'success',
                    summary: 'Success',
                    detail: 'Graffiti banner updated successfully!',
                  });
                  this.mediaDataManager.refreshData().subscribe();
                  this.router.navigate(['/media-configuration'], { fragment: 'graffiti-banner' });
                },
                error: (error) => {
                  this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: error?.error.title || 'Failed to update graffiti banner.',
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
