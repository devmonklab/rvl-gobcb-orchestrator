import { Component, OnInit, OnDestroy } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Store } from '@ngrx/store';
import { Observable, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { selectTermsAndConditions } from '../../../../core/modules/common/store/common.selectors';

@Component({
  selector: 'app-terms-conditions',
  templateUrl: './terms-conditions.component.html',
  styleUrls: ['./terms-conditions.component.css'],
  standalone: false,
})
export class TermsConditionsComponent implements OnInit, OnDestroy {
  termsAndConditions$: Observable<any>;
  termsAndConditions: any = null;
  sanitizedContent: SafeHtml | null = null;
  private destroy$ = new Subject<void>();

  constructor(
    private store: Store,
    private sanitizer: DomSanitizer
  ) {
    this.termsAndConditions$ = this.store.select(selectTermsAndConditions);
  }

  ngOnInit() {
    this.termsAndConditions$.pipe(takeUntil(this.destroy$)).subscribe(terms => {
      this.termsAndConditions = terms;
      if (terms?.description) {
        // Bypass security to allow inline styles from rich text editor
        this.sanitizedContent = this.sanitizer.bypassSecurityTrustHtml(terms.description);
      }
    });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
