import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MediaConfigurationPageType } from '../../../models/media-configuration-type';
import { ActivatedRoute, Router } from '@angular/router';
import { MediaConfigurationService } from '../../../services/media-configuration.service';
import { MessageService } from 'primeng/api';
import { MediaDataManagerService } from '../../../services/media-data-manager.service';

@Component({
  selector: 'app-create-gallery-page',
  standalone: false,
  templateUrl: './create-gallery-page.component.html',
  styleUrl: './create-gallery-page.component.scss'
})
export class CreateGalleryPageComponent {
  landingForm: FormGroup;
  noImageAvailable: boolean = false;
  programList: any;
  landingPageId: any = 0;
  landingPageType: string = '';
  landingPageDetailsFirstSegment: any;
  landingPageDetailsSecondSegment: any;
  imageUrl1: string = '';
  imageUrl2: string = '';
  imageUrl3: string = '';
  imageUrl4: string = '';
  imageUrl5: string = '';
  imageUrl6: string = '';
  imageUrl7: string = '';
  imageUrl8: string = '';
  imageUrl9: string = '';
  imageUrl10: string = '';
  selectedImages: { [key: number]: File } = {};
  firstSegmentImages: File[] = [];
  secondSegmentImages: File[] = [];
  selectedSize: number = 2;
  componentKey: number = 0;
  isUpdateDisabled: boolean = true;
  originalFormData: any = {};
  originalImageUrls: string[] = [];
  originalFirstSegmentImages: File[] = [];
  originalSecondSegmentImages: File[] = [];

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
      firstSegmentTitle: ['', [Validators.required, Validators.maxLength(40)]],
      secondSegmentTitle: ['', [Validators.required, Validators.maxLength(40)]],
      type: [MediaConfigurationPageType.Gallery_Page_Segment_1, [Validators.required]],
    });

    // Subscribe to form changes to enable/disable update button
    this.landingForm.valueChanges.subscribe(() => {
      this.checkForChanges();
    });
  }

  ngOnInit(): void {
    this.landingPageType = this.activatedRoute?.snapshot?.params['id'] ?? '';

    if (this.landingPageType) {
      this.getLandingPageByType();
    } else {
      this.onDropdownChange({ value: MediaConfigurationPageType.Gallery_Page_Segment_1 });
    }
  }

  getLandingPageByType() {
    this.mediaConfigurationService.getLandingPageList().subscribe({
      next: (response: any) => {
        this.landingPageDetailsFirstSegment = response.filter((item: any) => item.type === MediaConfigurationPageType.Gallery_Page_Segment_1);
        this.landingPageDetailsSecondSegment = response.filter((item: any) => item.type === MediaConfigurationPageType.Gallery_Page_Segment_2);

        this.formDataUpdate();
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

  onDropdownChange(event: any): void {
    const value = event.value;
    this.selectedImages = {};
    this.firstSegmentImages = [];
    this.secondSegmentImages = [];
    this.noImageAvailable = true;
    this.componentKey++;
  }

  formDataUpdate() {
    if (!this.landingPageDetailsFirstSegment || !this.landingPageDetailsSecondSegment) return;

    const firstItem = this.landingPageDetailsFirstSegment[0];
    const secondItem = this.landingPageDetailsSecondSegment[0];

    this.landingForm.patchValue({
      id: firstItem?.id ?? '',
      firstSegmentTitle: firstItem.title ?? '',
      secondSegmentTitle: secondItem.title ?? '',
      displayOrder: firstItem?.displayOrder
    });

    for (let i = 1; i <= 10; i++) {
      (this as any)[`imageUrl${i}`] = '';
    }

    this.landingPageDetailsFirstSegment.forEach((item: any) => {
      const displayOrder = item.displayOrder;
      const imageUrl = item.imageUrl ?? '';
      if (displayOrder && displayOrder >= 1 && displayOrder <= 6) {
        (this as any)[`imageUrl${displayOrder}`] = imageUrl;
      }
    });

    this.landingPageDetailsSecondSegment.forEach((item: any) => {
      const displayOrder = item.displayOrder;
      const imageUrl = item.imageUrl ?? '';
      if (displayOrder && displayOrder >= 1 && displayOrder <= 4) {
        (this as any)[`imageUrl${displayOrder + 6}`] = imageUrl;
      }
    });

    this.originalFormData = { ...this.landingForm.value };
    this.originalImageUrls = [];
    for (let i = 1; i <= 10; i++) {
      this.originalImageUrls.push((this as any)[`imageUrl${i}`]);
    }
    this.originalFirstSegmentImages = [...this.firstSegmentImages];
    this.originalSecondSegmentImages = [...this.secondSegmentImages];
    this.isUpdateDisabled = true; 
  }

  checkForChanges() {
    if (!this.landingPageType) return; 

    const currentFormData = this.landingForm.value;
    const formChanged = JSON.stringify(this.originalFormData) !== JSON.stringify(currentFormData);
    let imagesChanged = false;

    // Check if selectedImages object has any entries (new images selected)
    if (Object.keys(this.selectedImages).length > 0) {
      imagesChanged = true;
    }

    // Check if current image URLs differ from original
    for (let i = 1; i <= 10; i++) {
      const currentUrl = (this as any)[`imageUrl${i}`] || '';
      const originalUrl = this.originalImageUrls[i - 1] || '';
      if (currentUrl !== originalUrl) {
        imagesChanged = true;
        break;
      }
    }

    // Check if segment images arrays have changed
    if (this.firstSegmentImages.length !== this.originalFirstSegmentImages.length ||
        this.secondSegmentImages.length !== this.originalSecondSegmentImages.length) {
      imagesChanged = true;
    }

    this.isUpdateDisabled = !(formChanged || imagesChanged);
  }

  onImageSelected(file: File | null, id: number): void {
    if (file) {
      this.selectedImages[id] = file;

      if (id >= 1 && id <= 6) {
        this.updateSegmentImages(file, id, 'first');
      } else if (id >= 7 && id <= 10) {
        this.updateSegmentImages(file, id, 'second');
      }

      this.noImageAvailable = false;
    }
    this.checkForChanges(); 
  }

  private updateSegmentImages(file: File, id: number, segment: 'first' | 'second'): void {
    if (segment === 'first') {
      const index = id - 1;
      this.firstSegmentImages[index] = file;
    } else {
      const index = id - 7;
      this.secondSegmentImages[index] = file;
    }
  }

  onCancel(): void {
    this.router.navigate(['/media-configuration'], { fragment: 'gallery-page' });
  }

  async submit() {
    if (this.landingPageType === MediaConfigurationPageType.Gallery_Page_Segment_1) {
      for (const item of this.landingPageDetailsFirstSegment) {
        const index = item.displayOrder - 1;
        if (!this.firstSegmentImages[index]) {
          if (typeof item.imageUrl === 'string') {
            const fileName = `segment1-${index + 1}.png`;
            const file = await this.convertRemoteUrlToFile(item.imageUrl, fileName);
            this.firstSegmentImages[index] = file!;
          }
        }
      }
    } else if (this.landingPageType === MediaConfigurationPageType.Gallery_Page_Segment_2) {
      for (const item of this.landingPageDetailsSecondSegment) {
        const index = item.displayOrder - 1;
        if (!this.secondSegmentImages[index]) {
          if (typeof item.imageUrl === 'string') {
            const fileName = `segment2-${index + 1}.png`;
            const file = await this.convertRemoteUrlToFile(item.imageUrl, fileName);
            this.secondSegmentImages[index] = file!;
          }
        }
      }
    }

    const formData = new FormData();
    formData.append('FirstSegmentTitle', this.landingForm.get('firstSegmentTitle')?.value);
    formData.append('SecondSegmentTitle', this.landingForm.get('secondSegmentTitle')?.value);

    this.firstSegmentImages.forEach((file, index) => {
      if (file) {
        formData.append('FirstSegmentImageFiles', file);
      }
    });

    this.secondSegmentImages.forEach((file, index) => {
      if (file) {
        formData.append('SecondSegmentImageFiles', file);
      }
    });

    let imageValidation = { isValid: true, message: '' };

    const segment1Images = this.firstSegmentImages.filter(img => img).length;
    if (segment1Images < 6) {
      imageValidation = {
        isValid: false,
        message: `Segment 1 requires exactly 6 images. Currently ${segment1Images} images selected.`
      };
    }

    const segment2Images = this.secondSegmentImages.filter(img => img).length;
    if (segment2Images < 4) {
      imageValidation = {
        isValid: false,
        message: `Segment 2 requires exactly 4 images. Currently ${segment2Images} images selected.`
      };
    }


    if (!imageValidation.isValid && this.landingPageType === '') {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: imageValidation.message,
      });
      return;
    }

    if (this.landingPageType === '') {
      this.mediaConfigurationService.addGalleryPageImages(formData).subscribe({
        next: (response: any) => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Gallery page created successfully!',
          });
          this.mediaDataManager.refreshData().subscribe();
          this.router.navigate(['/media-configuration'], { fragment: 'gallery-page' });
        },
        error: (error) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: error?.error.title || 'Failed to create gallery page.',
          });
        },
      });
    } else {
      this.mediaConfigurationService.addGalleryPageImages(formData).subscribe({
        next: (response: any) => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Gallery page updated successfully!',
          });
          this.mediaDataManager.refreshData().subscribe();
          this.router.navigate(['/media-configuration'], { fragment: 'gallery-page' });
        },
        error: (error) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: error?.error.title || 'Failed to update gallery page.',
          });
        },
      });
    }
  }

  async convertRemoteUrlToFile(url: string, fileName: string): Promise<File | null> {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Image fetch failed');
      const blob = await response.blob();
      const file = new File([blob], fileName, { type: blob.type });
      return file;
    } catch (error) {
      console.error('Error fetching remote image as file:', error);
      return null;
    }
  }
}
