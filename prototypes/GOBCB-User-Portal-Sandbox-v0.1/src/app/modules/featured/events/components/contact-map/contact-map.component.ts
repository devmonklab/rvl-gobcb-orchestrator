import { Component, OnInit, OnDestroy } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { CommonStoreService } from '@modules/core/modules/common/store/common-store.service';
import { CommonState } from '@modules/core/modules/common/store/common.reducer';
import { selectLandingPageImages } from '@modules/core/modules/common/store/common.selectors';
import { Store, select } from '@ngrx/store';
import { Observable, Subject } from 'rxjs';
import { map, takeUntil } from 'rxjs/operators';

@Component({
  selector: 'app-contact-map',
  templateUrl: './contact-map.component.html',
  styleUrls: ['./contact-map.component.scss'],
  standalone: false,
})
export class ContactMapComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  // List of locations
  locations = [
    {
      title: 'BCB Headquarters',
      src: 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3652.5847346086002!2d90.41413211201872!3d23.726519078597892!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3755b9780ac6ca8f%3A0xa417901660975a52!2z4Kas4Ka_4Ka44Ka_4Kas4Ka_IOCmueCnh-CmoSDgpoXgpqvgpr_gprg!5e0!3m2!1sbn!2sbd!4v1733850989426!5m2!1sbn!2sbd',
    }

  ];

  // Current selected location source
  currentLocationSrc: string;

  // Current sanitized location for iframe
  currentLocation: SafeResourceUrl;
  contactUsImage: SafeResourceUrl | null = null;
  contactUsImage$: Observable<SafeResourceUrl | null>;

  constructor(
    private sanitizer: DomSanitizer,
    private commonStore: CommonStoreService,
    private store: Store
  ) {
    // Set default location
    this.currentLocationSrc = this.locations[0].src;
    this.currentLocation = this.sanitizer.bypassSecurityTrustResourceUrl(
      this.currentLocationSrc
    );

    // Initialize the observable
    this.contactUsImage$ = this.store.select(selectLandingPageImages)
      .pipe(
        map(res => {
          if (res && Array.isArray(res) && res.length > 0) {
            const contactUs = res.find((item: any) => item.type === 'Contact_Us');

            if (contactUs && contactUs.imageUrl) {
              return this.sanitizer.bypassSecurityTrustResourceUrl(
                contactUs.imageUrl
              );
            }
          }
          return null;
        })
      );
  }

  ngOnInit(): void { }

  // Change location based on dropdown selection
  changeLocation(): void {
    this.currentLocation = this.sanitizer.bypassSecurityTrustResourceUrl(
      this.currentLocationSrc
    );
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}