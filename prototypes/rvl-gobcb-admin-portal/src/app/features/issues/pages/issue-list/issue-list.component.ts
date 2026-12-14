import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { Table } from 'primeng/table';
import { IssueService } from '../../services/issue.service';
import { LazyLoadMeta, MessageService } from 'primeng/api';
import { ActivatedRoute, Router } from '@angular/router';
import { QueryModel } from '../../../../shared/models/query.model';
import { CommonService } from '../../../../shared/services/common.service';
import { ProgramService } from '../../../../core/services/program.service';

@Component({
  selector: 'app-issue-list',
  standalone: false,
  templateUrl: './issue-list.component.html',
  styleUrl: './issue-list.component.scss'
})
export class IssueListComponent {
  private readonly destroyRef = inject(DestroyRef);
  issueList: any = [];
  dialogVisible: boolean = false;
  issueDetails: any;
  feedbackForm: FormGroup;
  paymentInfo: any;
  totalSize: number = 0;
  queryModel: QueryModel = new QueryModel(0, 10);
  first: number = 0;
  selectedStatus: string = '';
  selectedSearchType: string = '';
  currentProgramId: number = 0;
  statusOptions = [
    { label: 'All Status', value: '' },
    { label: 'Open', value: 'Open' },
    { label: 'Resolved', value: 'Resolved' }
  ];
  searchTypeOptions = [
    { label: 'Issue Number', value: 'IssueId' },
    { label: 'Order Number', value: 'OrderId' },
    { label: 'Phone Number', value: 'PhoneNumber' },
    { label: 'Transaction ID', value: 'TxnId' },
  ];
  
  constructor(
    private readonly fb: FormBuilder,
    private readonly issueService: IssueService,
    private readonly messageService: MessageService,
    private readonly router: Router,
    private readonly activatedRoute: ActivatedRoute,
    private readonly commonService: CommonService,
    private readonly programService: ProgramService
  ) {
    this.feedbackForm = this.fb.group({
      status:['Open'],
      feedback: [null, [Validators.required,Validators.maxLength(600), this.noWhitespaceValidator]]
    });
  }

  ngOnInit() {
    this.programService.programId$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(programId => {
      this.currentProgramId = programId;
      this.getIssueList();
    });
  }

  noWhitespaceValidator(control: AbstractControl): ValidationErrors | null {
    const isWhitespace = (control.value || '').trim().length === 0;
    const isValid = !isWhitespace;
    return isValid ? null : { whitespace: true };
  }

  onGlobalFilter(table: Table, event: Event) {
    table.filterGlobal((event.target as HTMLInputElement).value, 'contains');
  }

  openIssueDetails(issueInfo: any) {
  this.router.navigate(['/issues', issueInfo.id, 'details']);
}


  loadData(event: LazyLoadMeta) {
    this.queryModel = {
      ...this.commonService.getPaginationQuery(event, this.queryModel),
    };
    this.getIssueList();
  }

  getIssueList() {
    const statusFilter = this.selectedStatus || 'all';
    const programId = this.currentProgramId > 0 ? this.currentProgramId : undefined;

    this.issueService.getIssueList(statusFilter, this.queryModel, programId).subscribe({
      next: (res: any) => {
        this.first = this.queryModel.pageOffset * this.queryModel.pageSize;
        this.issueList = res.items;
        this.totalSize = res.totalCount;
      },
      error: (err) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.title || 'Failed.',
        });
      }
    });
  }

  onStatusFilter(): void {
    this.queryModel.pageOffset = 0;
    this.getIssueList();
  }
  
  onSearch(){
    const hasSearchValue = this.queryModel.search && this.queryModel.search.trim() !== '';
    const hasSearchType = this.selectedSearchType && this.selectedSearchType !== '';

    if (hasSearchValue && !hasSearchType) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Please select a search type',
      });
      return;
    }

    if (hasSearchType && !hasSearchValue) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Please enter a search value',
      });
      return;
    }

    if (!hasSearchType && !hasSearchValue) {
      this.queryModel.search = '';
      this.queryModel.searchType = '';
    } else {
      this.queryModel.searchType = this.selectedSearchType;
    }

    this.queryModel.pageOffset = 0;
    this.queryModel.pageSize = 10;
    this.getIssueList();
  }

  onSearchTypeChange(): void {
    this.queryModel.search = '';
  }

  onClearSearchType(): void {
    this.selectedSearchType = '';
    this.queryModel.search = '';
    this.queryModel.searchType = '';
    this.queryModel.pageOffset = 0;
    this.getIssueList();
  }

  get searchPlaceholder(): string {
    switch (this.selectedSearchType) {
      case 'IssueId':
        return 'Enter issue number';
      case 'OrderId':
        return 'Enter order number';
      case 'PhoneNumber':
        return 'Enter phone number';
      case 'TxnId':
        return 'Enter transaction ID';
      default:
        return 'Select a search type';
    }
  }

  updateStatus(status: string, id: number) {
    const payload = {
      feedback: this.feedbackForm.value.feedback,
      status: status
    };

    this.issueService.updateStatus(id, payload).subscribe({
      next: (res: any) => {
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Successfully status updated.',
        });
        
        // Refresh the current list instead of navigating to different routes
        this.getIssueList();
      },
      error: (err) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.title || 'Failed.',
        });
      }
    });
  }

  clearForm() {
    this.feedbackForm.reset({
      id: 0,
      feedback: null
    });
  }

  reloadCurrentPage(): void {
    this.getIssueList();
  }
}