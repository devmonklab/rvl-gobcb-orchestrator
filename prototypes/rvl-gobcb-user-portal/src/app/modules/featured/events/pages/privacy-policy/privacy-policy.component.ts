import { Component, OnInit, OnDestroy } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Store } from '@ngrx/store';
import { Observable, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { selectPrivacyPolicy } from '../../../../core/modules/common/store/common.selectors';

@Component({
  selector: 'app-privacy-policy',
  templateUrl: './privacy-policy.component.html',
  styleUrls: ['./privacy-policy.component.css'],
  standalone: false,
})
export class PrivacyPolicyComponent implements OnInit, OnDestroy {
  privacyPolicy$: Observable<any>;
  privacyPolicy: any = null;
  sanitizedContent: SafeHtml | null = null;
  private destroy$ = new Subject<void>();

  constructor(
    private store: Store,
    private sanitizer: DomSanitizer
  ) {
    this.privacyPolicy$ = this.store.select(selectPrivacyPolicy);
  }

  ngOnInit() {
    this.privacyPolicy$.pipe(takeUntil(this.destroy$)).subscribe(policy => {
      this.privacyPolicy = policy;
      if (policy?.description) {
        // Bypass security to allow inline styles from rich text editor
        this.sanitizedContent = this.sanitizer.bypassSecurityTrustHtml(policy.description);
      }
    });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
