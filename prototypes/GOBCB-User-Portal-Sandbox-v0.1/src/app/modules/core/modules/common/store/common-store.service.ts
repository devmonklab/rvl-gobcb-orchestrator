import { Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import { Observable, take, combineLatest } from 'rxjs';
import * as CommonActions from './common.actions';
import * as CommonSelectors from './common.selectors';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { HeaderFooterData, SocialMediaSettings } from '../../../models/header-footer-data';

@Injectable({ providedIn: 'root' })
export class CommonStoreService {
  constructor(private store: Store, private sanitizer: DomSanitizer) {}

  loadCommon() {
    this.store.dispatch(CommonActions.loadCommon());
  }

  getLandingPageImages(): Observable<any[]> {
    return this.store.select(CommonSelectors.selectLandingPageImages);
  }

  getCommonLoading(): Observable<boolean> {
    return this.store.select(CommonSelectors.selectCommonLoading);
  }

  loadHeaderFooterData() {
    combineLatest([
      this.store.select(CommonSelectors.selectHeaderFooterData),
      this.store.select(CommonSelectors.selectHeaderFooterLoading)
    ]).pipe(take(1)).subscribe(([data, loading]) => {
      if (!data && !loading) {
        this.store.dispatch(CommonActions.loadHeaderFooterData());
      }
    });
  }

  getHeaderFooterData(): Observable<HeaderFooterData | null> {
    return this.store.select(CommonSelectors.selectHeaderFooterData);
  }

  getSocialMediaUrls(): Observable<SocialMediaSettings | null> {
    return this.store.select(CommonSelectors.selectSocialMediaUrls);
  }

  getBrandImageUrl(): Observable<string | undefined> {
    return this.store.select(CommonSelectors.selectBrandImageUrl);
  }

  getContactInfo(): Observable<any> {
    return this.store.select(CommonSelectors.selectContactInfo);
  }

  getHeaderFooterLoading(): Observable<boolean> {
    return this.store.select(CommonSelectors.selectHeaderFooterLoading);
  }

  getHeaderFooterError(): Observable<any> {
    return this.store.select(CommonSelectors.selectHeaderFooterError);
  }

  getSanitizedImageUrl(url: string): SafeResourceUrl {
    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  }
}
