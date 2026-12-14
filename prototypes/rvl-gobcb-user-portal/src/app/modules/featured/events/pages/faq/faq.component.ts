import { Component, OnInit, OnDestroy } from '@angular/core';
import { Store } from '@ngrx/store';
import { Observable, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { selectFaqs } from '../../../../core/modules/common/store/common.selectors';

@Component({
  selector: 'app-faq',
  templateUrl: './faq.component.html',
  styleUrls: ['./faq.component.scss'],
  standalone: false,
})
export class FaqComponent implements OnInit, OnDestroy {
  faqs$: Observable<any[]>;
  faqList: any[] = [];
  private destroy$ = new Subject<void>();

  constructor(private store: Store) {
    this.faqs$ = this.store.select(selectFaqs);
  }

  ngOnInit() {
    this.faqs$.pipe(takeUntil(this.destroy$)).subscribe(faqs => {
      if (faqs && faqs.length > 0) {
        this.faqList = faqs.map(faq => ({
          id: faq.displayOrder,
          question: faq.title,
          answer: faq.description
        }));
      } else {
        this.faqList = [];
      }
    });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
