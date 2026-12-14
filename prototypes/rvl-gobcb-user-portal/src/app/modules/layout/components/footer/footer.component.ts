import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { Subject, takeUntil } from 'rxjs';
import { SocialMediaSettings } from '@modules/core/models/header-footer-data';
import { CommonStoreService } from '@modules/core/modules/common/store/common-store.service';
import { LanguageService } from '@modules/shared/services/language.service';

@Component({
  selector: 'app-footer',
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.scss',
  standalone: false,
})
export class FooterComponent implements OnInit, OnDestroy {
  socialMediaSettings: SocialMediaSettings | null = null;
  contactInfo: any = null;
  currentYear: number = new Date().getFullYear();
  loading = false;
  private destroy$ = new Subject<void>();
  private languageService = inject(LanguageService);

  get currentLang(): string {
    return this.languageService.getCurrentLanguage();
  }

  constructor(
    private commonStoreService: CommonStoreService
  ) {}

  ngOnInit() {
    this.commonStoreService.loadHeaderFooterData();
    
    this.commonStoreService.getHeaderFooterData()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (data) => {
          if (data) {
            this.socialMediaSettings = {
              facebookUrl: data.facebookUrl,
              instagramUrl: data.instagramUrl,
              linkedInUrl: data.linkedInUrl,
              twitterUrl: data.twitterUrl,
            };
            
            this.contactInfo = {
              phoneNumber: data.phoneNumber,
              email: data.email,
              officeAddress: data.officeAddress,
              title: data.title,
              brandImageUrl: data.brandImageUrl,
              poweredByImageUrl: data.poweredByImageUrl
            };
          }
        },
        error: (error) => {
        }
      });

    this.commonStoreService.getHeaderFooterLoading()
      .pipe(takeUntil(this.destroy$))
      .subscribe(loading => {
        this.loading = loading;
      });

    this.commonStoreService.getHeaderFooterError()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (error) => {
          if (error) {
          }
        }
      });
  }

  get addressLines(): string[] {
    const address = this.contactInfo?.officeAddress;
    if (!address) return [];
    const lastCommaIndex = address.lastIndexOf(',');
    if (lastCommaIndex === -1) {
      return [address.trim()];
    }
    const secondLastCommaIndex = address.lastIndexOf(',', lastCommaIndex - 1);
    if (secondLastCommaIndex === -1) {
      return [address.trim()];
    }
    const firstPart = address.substring(0, secondLastCommaIndex).trim();
    const secondPart = address.substring(secondLastCommaIndex + 1).trim();
    return [firstPart, secondPart];
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
