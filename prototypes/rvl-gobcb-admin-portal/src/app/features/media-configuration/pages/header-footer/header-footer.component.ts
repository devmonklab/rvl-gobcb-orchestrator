import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MediaConfigurationService } from '../../services/media-configuration.service';
import { MessageService } from 'primeng/api';

@Component({
  selector: 'app-header-footer',
  standalone: false,
  templateUrl: './header-footer.component.html',
  styleUrl: './header-footer.component.scss'
})
export class HeaderFooterComponent {
  headerFooterForm: FormGroup;
  selectedBrandImage: any;
  selectedPoweredByImage: any;
  noImageAvailable: boolean = false;
  isUpdateDisabled: boolean = true;
  originalFormData: any = {};
  originalBrandImage: any = null;
  originalPoweredByImage: any = null;

  constructor(
    private readonly fb: FormBuilder,
    private readonly mediaConfigurationService: MediaConfigurationService,
    private readonly messageService: MessageService,
  ) {
    this.headerFooterForm = this.fb.group({
      brandImageUrl: [''],
      poweredByImageUrl: [''],
      facebookUrl: ['', [this.urlValidator('facebook.com')]],
      instagramUrl: ['', [this.urlValidator('instagram.com')]],
      linkedInUrl: ['', [this.urlValidator('linkedin.com')]],
      twitterUrl: ['', [this.urlValidator('x.com|twitter.com')]],
      title: ['', [Validators.required, Validators.maxLength(40)]],
      phoneNumber: ['', [Validators.pattern(/^[+0-9][0-9-\s]*$/)]],
      email: ['', [Validators.pattern(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/)]],
      officeAddress: ['']
    });

    this.headerFooterForm.valueChanges.subscribe(() => {
      this.checkForChanges();
    });
  }

  ngOnInit(): void {
    this.fetchHeaderFooter();
  }

  fetchHeaderFooter(): void {
    this.mediaConfigurationService.getHeaderFooter().subscribe((data: any) => {
      if (Array.isArray(data) && data?.length > 0) {
        const headerFooterData = data[0];
        this.headerFooterForm.patchValue({
          brandImageUrl: headerFooterData.brandImageUrl ?? '',
          poweredByImageUrl: headerFooterData.poweredByImageUrl ?? '',
          facebookUrl: headerFooterData.facebookUrl ?? '',
          instagramUrl: headerFooterData.instagramUrl ?? '',
          linkedInUrl: headerFooterData.linkedInUrl ?? '',
          twitterUrl: headerFooterData.twitterUrl ?? '',
          title: headerFooterData.title ?? '',
          phoneNumber: headerFooterData.phoneNumber ?? '',
          email: headerFooterData.email ?? '',
          officeAddress: headerFooterData.officeAddress ?? ''
        });
        this.selectedBrandImage = headerFooterData.brandImageUrl ?? '';
        this.selectedPoweredByImage = headerFooterData.poweredByImageUrl ?? '';

        this.originalFormData = { ...this.headerFooterForm.value };
        this.originalBrandImage = this.selectedBrandImage;
        this.originalPoweredByImage = this.selectedPoweredByImage;
        this.isUpdateDisabled = true; 
      }
    });

  }

  checkForChanges() {
    const currentFormData = this.headerFooterForm.value;
    const formChanged = JSON.stringify(this.originalFormData) !== JSON.stringify(currentFormData);
    const brandImageChanged = this.selectedBrandImage !== this.originalBrandImage;
    const poweredByImageChanged = this.selectedPoweredByImage !== this.originalPoweredByImage;
    const imagesChanged = brandImageChanged || poweredByImageChanged;
    this.isUpdateDisabled = !(formChanged || imagesChanged);
  }

  onImageSelected(file: File | null, id: number): void {
    if (file) {
      if (id === 1) {
        this.selectedBrandImage = file;
      } else if (id === 2) {
        this.selectedPoweredByImage = file;
      }
    }
    this.checkForChanges(); 
  }

  urlValidator(allowedDomains: string) {
    return (control: any) => {
      const value = control.value;

      if (value === null || value === undefined || value.trim() === '') {
        return null;
      }
      if (!value.trim()) {
        return { invalidUrl: true };
      }

      const domainPattern = allowedDomains
        .split('|')
        .map(domain => `([a-zA-Z0-9.-]*\\.)?${domain.replace('.', '\\.')}`)
        .join('|');

      const urlPattern = new RegExp(
        `^(https?:\\/\\/)?(www\\.)?(${domainPattern})(\\/.*)?$`,
        'i'
      );
      return urlPattern.test(value) ? null : { invalidUrl: true };
    };
  }

  async updateHeaderFooter() {
    if (this.headerFooterForm.valid) {
      const formData = new FormData();

      if (this.selectedBrandImage) {
        if (typeof this.selectedBrandImage === 'string') {
          const blob = await this.convertRemoteUrlToBlob(this.selectedBrandImage);
          if (blob) {
            formData.append('brandImageUrl', blob, 'brandImage.jpg');
          }
        }
        else formData.append('brandImageUrl', this.selectedBrandImage);
      }
      if (this.selectedPoweredByImage) {
        if (typeof this.selectedPoweredByImage === 'string') {
          const blob = await this.convertRemoteUrlToBlob(this.selectedPoweredByImage);
          if (blob) {
            formData.append('poweredByImageUrl', blob, 'poweredby.jpg');
          }
        }
        else formData.append('poweredByImageUrl', this.selectedPoweredByImage);
      }
      formData.append('facebookUrl', this.headerFooterForm.get('facebookUrl')?.value ?? '');
      formData.append('instagramUrl', this.headerFooterForm.get('instagramUrl')?.value ?? '');
      formData.append('linkedInUrl', this.headerFooterForm.get('linkedInUrl')?.value ?? '');
      formData.append('twitterUrl', this.headerFooterForm.get('twitterUrl')?.value ?? '');
      formData.append('title', this.headerFooterForm.get('title')?.value);
      formData.append('phoneNumber', this.headerFooterForm.get('phoneNumber')?.value ?? '');
      formData.append('email', this.headerFooterForm.get('email')?.value ?? '');
      formData.append('officeAddress', this.headerFooterForm.get('officeAddress')?.value ?? '');


      this.mediaConfigurationService.updateHeaderFooter(formData).subscribe({
        next: (response) => {
          this.messageService.add({
            severity: 'success',
            summary: 'URLs Updated',
            detail: 'The Header Footer have been successfully updated.'
          });
          this.fetchHeaderFooter();
        },
        error: (error) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: error?.error?.title || 'Failed to update Header Footer.'
          });
        }
      });
    } else {
      this.messageService.add({
        severity: 'warn',
        summary: 'Invalid Form',
        detail: 'Please input valid data for all fields.'
      });
    }
  }

  async convertRemoteUrlToBlob(url: string): Promise<Blob | null> {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Image fetch failed');
      return await response.blob();
    } catch (error) {
      return null;
    }
  }

  preventLeadingWhitespace(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.value.startsWith(' ')) {
      input.value = input.value.trimStart();
      this.headerFooterForm.get('name')?.setValue(input.value);
    }
  }

  get isFormTouchedOrDirty(): boolean {
    const controls = this.headerFooterForm.controls;

    const isFormChanged = Object.values(controls).some(
      control => control.touched || control.dirty
    );

    const isImageUploaded =
      !!this.selectedBrandImage || !!this.selectedPoweredByImage;

    return isFormChanged || isImageUploaded;
  }
  removeImage(id: number): void {
    if (id === 1) {
      this.selectedBrandImage = null;
      this.headerFooterForm.get('brandImageUrl')?.setValue('');
    } else if (id === 2) {
      this.selectedPoweredByImage = null;
      this.headerFooterForm.get('poweredByImageUrl')?.setValue('');
    }
    this.checkForChanges(); 
  }
}
