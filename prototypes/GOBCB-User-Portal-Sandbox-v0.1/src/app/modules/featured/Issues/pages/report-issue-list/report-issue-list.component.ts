import {
  Component,
  OnInit,
  AfterViewInit,
  ViewChild,
  inject,
} from '@angular/core';
import { MatPaginator, MatPaginatorIntl } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { Router } from '@angular/router';
import { BookingApiService } from '@modules/core/services/api/booking-api.service';
import { CognitoService } from '@modules/shared/services/cognito.service';
import { IdentityStoreService } from '@modules/core/modules/identity/store/identity-store.service';
import { ReportIssue } from '../../models/report-issue';
import { LanguageService } from '@modules/shared/services/language.service';
import { TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-report-issue-list',
  templateUrl: './report-issue-list.component.html',
  styleUrls: ['./report-issue-list.component.scss'],
  standalone: false,
})
export class ReportIssueListComponent implements OnInit, AfterViewInit {
  issues = new MatTableDataSource<ReportIssue>();
  displayedColumns: string[] = [
    'issueId',
    'createdDate',
    'orderId',
    'status',
    'action',
  ];
  loading = true;
  visible = false;
  isLoading = true;
  currentLang: string = 'en';

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  private readonly cognitoService: CognitoService = inject(CognitoService);
  private readonly bookingApiService: BookingApiService =
    inject(BookingApiService);
  private readonly identityStore: IdentityStoreService = inject(IdentityStoreService);
  private readonly router: Router = inject(Router);
  private readonly languageService = inject(LanguageService);
  private readonly translate = inject(TranslateService);
  private readonly paginatorIntl = inject(MatPaginatorIntl);

  constructor() {
    // Delay configuration to ensure translations are loaded
    setTimeout(() => {
      this.configurePaginatorIntl();
    }, 100);

    this.translate.onLangChange.subscribe(() => {
      this.configurePaginatorIntl();
    });
  }

  configurePaginatorIntl() {
    const itemsPerPage = this.translate.instant('PAGINATOR.ITEMS_PER_PAGE');
    const nextPage = this.translate.instant('PAGINATOR.NEXT_PAGE');
    const previousPage = this.translate.instant('PAGINATOR.PREVIOUS_PAGE');
    const ofLabel = this.translate.instant('PAGINATOR.OF_LABEL');
    const currentLang = this.translate.currentLang || this.translate.defaultLang;

    this.paginatorIntl.itemsPerPageLabel = itemsPerPage;
    this.paginatorIntl.nextPageLabel = nextPage;
    this.paginatorIntl.previousPageLabel = previousPage;

    this.paginatorIntl.getRangeLabel = (page: number, pageSize: number, length: number) => {
      if (length === 0 || pageSize === 0) {
        return currentLang === 'bn' ? `০ ${ofLabel} ${length}` : `0 ${ofLabel} ${length}`;
      }
      const startIndex = page * pageSize;
      const endIndex = startIndex < length ? Math.min(startIndex + pageSize, length) : startIndex + pageSize;

      // Bengali format: "50 এর মধ্যে 1-5"
      // English format: "1 - 5 of 50"
      if (currentLang === 'bn') {
        return `${length} এর মধ্যে ${startIndex + 1}-${endIndex}`;
      } else {
        return `${startIndex + 1} - ${endIndex} ${ofLabel} ${length}`;
      }
    };

    this.paginatorIntl.changes.next();
  }

  ngOnInit(): void {
    this.currentLang = this.languageService.getCurrentLanguage();
    this.languageService.currentLanguage$.subscribe(lang => {
      this.currentLang = lang;
    });
    this.fetchIssues();
  }

  ngAfterViewInit(): void {
    this.attachPaginatorAndSort();
  }

  fetchIssues(): void {
    this.isLoading = true;
    const startTime = Date.now();

    this.identityStore.getUserProfile().subscribe({
      next: (userProfile) => {
        if (userProfile?.user_data?.user_id) {
          this.bookingApiService
            .getReportIssueByUserId(userProfile.user_data.user_id)
            .subscribe({
              next: (response) => {
                if (response) {
                  const transformedIssues = response.map(
                    (issue: ReportIssue) => ({
                      ...issue,
                      createdDate: issue.createdAt || '',
                      status: this.updateStatus(issue.status),
                    })
                  ).sort((a, b) => {
                    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
                  });
                  this.issues.data = transformedIssues;

                  const elapsedTime = Date.now() - startTime;
                  const remainingTime = Math.max(0, 600 - elapsedTime);

                  setTimeout(() => {
                    this.isLoading = false;
                    this.loading = false;
                    this.visible = true;
                    setTimeout(() => {
                      this.attachPaginatorAndSort();
                    }, 0);
                  }, remainingTime);
                }
              },
              error: () => {
                this.isLoading = false;
                this.loading = false;
              },
            });
        } else {
          this.isLoading = false;
          this.loading = false;
        }
      },
      error: () => {
        this.isLoading = false;
        this.loading = false;
      },
    });
  }

  attachPaginatorAndSort(): void {
    if (this.paginator && this.sort) {
      this.issues.paginator = this.paginator;
      this.issues.sort = this.sort;
    }
  }

  viewDetails(issue: ReportIssue): void {
    const currentLang = this.languageService.getCurrentLanguage();
    this.router.navigate(['/', currentLang, 'issues', 'issue-details', issue.publicOrderId]);
  }

  updateStatus(status: string): string
  {
    switch (status) {
      case 'Resolved':
        return 'Resolved';
      default:
        return 'Open';
    }
  }

  getStatusColor(status: string): string {
    switch (status) {
      case 'Pending':
        return 'bg-[#FDA71229] font-inter font-bold text-orange-700 px-3 py-1 rounded-lg min-w-[120px] text-center';
      case 'Resolved':
        return 'bg-[#12B76A29] font-inter font-bold text-green-800 px-3 py-1 rounded-lg min-w-[120px] text-center';
      default:
        return 'bg-gray-300 text-gray-700 px-3 py-1 rounded-lg min-w-[120px] text-center';
    }
  }
}
