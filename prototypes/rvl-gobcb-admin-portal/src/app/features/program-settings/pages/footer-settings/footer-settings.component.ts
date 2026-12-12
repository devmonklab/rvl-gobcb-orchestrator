import { Component } from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';
import { FooterSettingsService } from '../../services/footer-settings.service';
import { MessageService } from 'primeng/api';

@Component({
  selector: 'app-footer-settings',
  standalone: false,
  templateUrl: './footer-settings.component.html',
  styleUrl: './footer-settings.component.scss'
})
export class FooterSettingsComponent {
  socialUrlForm: FormGroup;

  constructor(
    private readonly fb: FormBuilder,
    private readonly footerSettingsService: FooterSettingsService,
    private readonly messageService: MessageService
  ) {
    this.socialUrlForm = this.fb.group({
      facebookUrl: ['', [this.urlValidator('facebook.com')]],
      instagramUrl: ['', [this.urlValidator('instagram.com')]],
      linkedinUrl: ['', [this.urlValidator('linkedin.com')]],
      twitterUrl: ['', [this.urlValidator('x.com|twitter.com')]],
    });
  }
  ngOnInit(): void {
    this.fetchSocialUrls();
  }

  fetchSocialUrls(): void {
    this.footerSettingsService.getSocialUrls().subscribe((data: any) => {
      if (Array.isArray(data) && data.length > 0) {
        const socialUrls = data[0];

        this.socialUrlForm.patchValue({
          facebookUrl: socialUrls.facebookUrl || '',
          instagramUrl: socialUrls.instagramUrl || '',
          linkedinUrl: socialUrls.linkedInUrl || '',
          twitterUrl: socialUrls.twitterUrl || ''
        });
      }
    });
  }
  updateSocialUrls(): void {
    if (this.socialUrlForm.valid) {
      const trimmedFormValues = Object.fromEntries(
        Object.entries(this.socialUrlForm.value).map(([key, value]) => [key, (value as string).trim()])
      );
      this.footerSettingsService.updateSocialUrls(trimmedFormValues).subscribe({
        next: (response) => {
          this.messageService.add({
            severity: 'success',
            summary: 'URLs Updated',
            detail: 'The social media URLs have been successfully updated.'
          });
          // window.location.reload();
          // Replaced hard reload with data refresh to improve user experience
          this.fetchSocialUrls();
        },
        error: (error) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: error?.error?.title || 'Failed to update social URLs.'
          });
        }
      });
    } else {
      this.messageService.add({
        severity: 'warn',
        summary: 'Invalid Form',
        detail: 'Please correct the errors in the form.'
      });
    }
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

  preventLeadingWhitespace(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.value.startsWith(' ')) {
      input.value = input.value.trimStart();
      this.socialUrlForm.get('name')?.setValue(input.value);
    }
  }


}
