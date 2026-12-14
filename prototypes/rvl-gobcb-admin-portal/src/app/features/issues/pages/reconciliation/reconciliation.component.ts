import { Component, OnInit, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReconciliationService } from '../../services/reconciliation.service';
import { MessageService } from 'primeng/api';
import { ProgramService } from '../../../../core/services/program.service';

@Component({
  selector: 'app-reconciliation',
  standalone: false,
  templateUrl: './reconciliation.component.html',
  styleUrl: './reconciliation.component.scss'
})
export class ReconciliationComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  totalSize: number = 0;
  dialogVisible: boolean = false;
  reconciliationDetails: any = null;
  paymentInfo: any;
  _selectedSearchOption: string = '';
  searchQuery: string = '';
  searchResults: any = null;
  searchPlaceholder: string = 'Select Search Type*';
  phoneNumberPattern = /^01[3-9][0-9]{8}$/;
  searchPerformed: boolean = false;
  selectedProgramId: number = 0;

  constructor(
    private readonly reconciliationService: ReconciliationService,
    private readonly messageService: MessageService,
    private readonly programService: ProgramService
  ) { }

  ngOnInit() {
    this.programService.programId$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(id => {
      this.selectedProgramId = id;
    });
  }

  searchOptions = [
    { label: 'Order Number', value: 'orderNumber' },
    { label: 'Transaction ID', value: 'transactionId' },
    { label: 'Ticket Number', value: 'ticketNumber' },
    { label: 'Phone Number', value: 'phoneNo' },
  ]
 
  get selectedSearchOption(): string {
    return this._selectedSearchOption;
  }

  set selectedSearchOption(value: string) {
    this._selectedSearchOption = value;
    this.searchQuery = ''; 
    this.updateSearchPlaceholder();
  }
  updateSearchPlaceholder() {
    const placeholders: { [key: string]: string } = {
      orderNumber: 'Enter Order Number...',
      transactionId: 'Enter Transaction ID...',
      ticketNumber: 'Enter Ticket Number...',
      phoneNo: 'Enter Phone Number...'
    };
    this.searchPlaceholder = placeholders[this.selectedSearchOption];
  }


  searchReconciliation() {
    if (!this.selectedSearchOption) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Please select a search type.',
      });
      return;
    }

    let trimmedQuery = this.searchQuery.trim();

    if (!trimmedQuery) {
      const searchTypeLabel = this.searchOptions.find(option => option.value === this.selectedSearchOption)?.label;
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: `Please enter a valid ${searchTypeLabel} to search .`,
      });
      return;
    }

     // Strip +880 prefix from phone number if present
    if (this.selectedSearchOption === 'phoneNo' && trimmedQuery.startsWith('+880')) {
      trimmedQuery = '0' + trimmedQuery.slice(4);
    }

    if(this.selectedSearchOption === 'phoneNo' && !this.phoneNumberPattern.test(trimmedQuery)) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Please enter a valid 11 digit phone number.',
      });
      return;
    }

    if(this.selectedSearchOption === 'phoneNo' && !this.phoneNumberPattern.test(trimmedQuery)) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Please enter a valid 11 digit phone number.',
      });
      return;
    }

    this.reconciliationService.getReconciliationDetails(this.selectedSearchOption, trimmedQuery, this.selectedProgramId).subscribe({
      next: (data) => {
        this.searchResults = [...data].reverse();;
        this.paymentInfo = this.searchResults[0]?.paymentInfo ? JSON.parse(this.searchResults[0]?.paymentInfo) : '';
        this.totalSize=this.searchResults.length;
        this.searchPerformed = true;
      },
      error: (err) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.title,
        });
      }
    });
  }

  openDetailsModal(item: any) {
    this.dialogVisible = true;
  }

  clearSearchField() {
    this.selectedSearchOption = '';
    this.searchQuery = '';
    this.searchPlaceholder = 'Select Search Type'; 
    this.dialogVisible = false;
  }

  parseData(paymentInfo: string): any {
    if (!paymentInfo) {
      return null; 
    }
    try {
      return JSON.parse(paymentInfo)?.data;
    } catch (error) {
      return null;
    }
  }
}
