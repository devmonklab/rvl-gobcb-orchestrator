import { Component, OnInit } from '@angular/core';
import { ContentEditorService } from '../../../services/content-editor.service';
import { TicketPricing } from '../../../models/ticket-pricing';
import { ConfirmationService, LazyLoadMeta, MessageService, MenuItem } from 'primeng/api';
import { CommonService } from '../../../../../shared/services/common.service';
import { QueryModel } from '../../../../../shared/models/query.model';
import { Subject, throttleTime } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';

@Component({
  selector: 'app-ticket-pricing-list',
  standalone: false,
  templateUrl: './ticket-pricing-list.component.html',
  styleUrl: './ticket-pricing-list.component.scss'
})
export class TicketPricingListComponent implements OnInit {
  ticketPricingList: TicketPricing[] = [];
  totalSize: number = 0;
  queryModel: QueryModel = new QueryModel(0, 10);
  searchValueChanged = new Subject<string>();
  first: number = 0;
  navigationItems: MenuItem[] = [];
  activeItem: MenuItem = {};

  options = [
    { label: '10', value: 10 },
    { label: '50', value: 50 },
    { label: '100', value: 100 },
  ];

  constructor(
    private readonly contentEditorService: ContentEditorService,
    private readonly messageService: MessageService,
    private readonly commonService: CommonService,
    private readonly router: Router,
    private readonly route: ActivatedRoute,
    private readonly confirmationService: ConfirmationService
  ) { }

  ngOnInit(): void {
    this.initNavigation();
    this.searchValueChanged.pipe(throttleTime(300)).subscribe((searchValue) => {
      this.queryModel.search = searchValue?.trim();
      this.fetchTicketPricing();
    });
    this.fetchTicketPricing();
  }

  initNavigation(): void {
    this.navigationItems = [
      { 
        label: 'Terms & Conditions', 
        routerLink: '/content-editor/terms-conditions',
      },
      { 
        label: 'FAQ', 
        routerLink: '/content-editor/faq',
      },
      { 
        label: 'Privacy Policy', 
        routerLink: '/content-editor/privacy-policy',
      },
      { 
        label: 'Notice', 
        routerLink: '/content-editor/notice',
      }//,
      // { 
      //   label: 'Ticket Pricing', 
      //   routerLink: '/content-editor/ticket-pricing',
      // }
    ];
    this.activeItem = this.navigationItems[4];
  }

  fetchTicketPricing(): void {
    this.contentEditorService.getTicketPricingList(this.queryModel).subscribe({
      next: (response: { items: TicketPricing[], totalCount: number }) => {
        this.first = this.queryModel.pageOffset * this.queryModel.pageSize;
        this.ticketPricingList = response.items;
        this.totalSize = response.totalCount;
      },
      error: (err) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.title || 'Failed to get ticket pricing list.'
        });
      }
    });
  }

  navigateToCreate(): void {
    this.router.navigate(['create'], { relativeTo: this.route });
  }

  navigateToUpdate(id: number): void {
    this.router.navigate(['/content-editor/ticket-pricing/edit'], { 
      queryParams: { id: id } 
    });
  }

  togglePublishStatus(item: TicketPricing, event: any): void {
    const isPublished = event.checked;
    const intendedAction = isPublished ? 'publish' : 'unpublish';
    const confirmMessage = `Are you sure you want to ${intendedAction} this ticket pricing?`;
    const confirmHeader = `${intendedAction.charAt(0).toUpperCase() + intendedAction.slice(1)} Confirmation`;

    this.confirmationService.confirm({
      message: confirmMessage,
      header: confirmHeader,
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: "p-button-text",
      rejectButtonStyleClass: "p-button-text",
      acceptIcon: "none",
      rejectIcon: "none",
      accept: () => {
        const serviceCall = isPublished 
          ? this.contentEditorService.publishTicketPricing(item.id)
          : this.contentEditorService.unpublishTicketPricing(item.id);

        serviceCall.subscribe({
          next: () => {
            item.isPublished = isPublished;
            this.messageService.add({
              severity: 'success',
              summary: `${intendedAction.charAt(0).toUpperCase() + intendedAction.slice(1)}ed`,
              detail: `Ticket pricing ${intendedAction}ed successfully`
            });
          },
          error: (err) => {
            item.isPublished = !isPublished;
            this.messageService.add({
              severity: 'error',
              summary: `${intendedAction.charAt(0).toUpperCase() + intendedAction.slice(1)} Failed`,
              detail: err?.error?.title || `Failed to ${intendedAction} ticket pricing`
            });
          }
        });
      },
      reject: () => {
        item.isPublished = !isPublished;
      }
    });
  }

  deleteTicketPricing(item: TicketPricing): void {
    this.confirmationService.confirm({
      message: `Are you sure you want to delete the ticket pricing for "${item.programName} - ${item.venueName}"?`,
      header: 'Delete Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-danger p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',
      accept: () => {
        this.contentEditorService.deleteTicketPricing(item.id).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Ticket pricing deleted successfully'
            });
            this.fetchTicketPricing();
          },
          error: (err) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.error?.title || 'Failed to delete ticket pricing'
            });
          }
        });
      },
      reject: () => {}
    });
  }

  loadData(event: LazyLoadMeta) {
    this.queryModel = {
      ...this.commonService.getPaginationQuery(event, this.queryModel),
    };
    this.fetchTicketPricing();
  }

  onSearch() {
    this.queryModel.pageOffset = 0;
    this.queryModel.pageSize = 10;
    this.searchValueChanged.next(this.queryModel.search);
  }

  onPageChange(event: any) {
    this.queryModel.pageSize = event.rows;
    this.loadData(event);
  }
}
