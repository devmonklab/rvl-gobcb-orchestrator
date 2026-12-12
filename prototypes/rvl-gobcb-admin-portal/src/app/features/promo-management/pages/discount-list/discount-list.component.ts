import { Component, ViewChild } from '@angular/core';
import { TableLazyLoadEvent } from 'primeng/table';
import { PromoManagementService } from '../../services/promo-management.service';
import { ConfirmationService, LazyLoadMeta, MenuItem, MessageService } from 'primeng/api';
import { Menu } from 'primeng/menu';
import { Router } from '@angular/router';
import { QueryModel } from '../../../../shared/models/query.model';
import { Subject, throttleTime } from 'rxjs';
import { CommonService } from '../../../../shared/services/common.service';

@Component({
  selector: 'app-discount-list',
  standalone: false,
  templateUrl: './discount-list.component.html',
  styleUrl: './discount-list.component.scss'
})
export class DiscountListComponent {
  @ViewChild('menu') menu!: Menu;

  queryModel: QueryModel = new QueryModel(0, 10);
  first: number = 0;
  totalSize: number = 0;
  discountList: any[] = [];
  menuItems!: MenuItem[];
  menuIndex: number | null = null;
  currentRequestData: any;
  searchValueChanged = new Subject<string>();

  constructor(
    private readonly promoService: PromoManagementService,
    private readonly messageService: MessageService,
    private readonly router: Router,
    private readonly commonService: CommonService,
    private readonly confirmationService: ConfirmationService
  ) { }

  menuInit() {
    this.menuItems = [
      {
        label: 'Update Discount',
        icon: 'pi pi-file-edit',
        command: () => {
          this.editDiscount();
        }
      },
      {
        label: 'Delete Discount',
        icon: 'pi pi-trash',
        command: () => {
          this.confirmDelete();
        }
      },
    ];
  }


  editDiscount(): void {
    if (this.currentRequestData) {
      const discountId = this.currentRequestData.discountAssigns[0].discountId;
      this.router.navigate(['promo-management/discount/edit-discount', discountId]);
    }
  }

  confirmDelete(): void {
    const discountId = this.currentRequestData.discountAssigns[0].discountId;
  
    this.confirmationService.confirm({
      message: 'Are you sure you want to delete this discount?',
      header: 'Delete Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-danger p-button-text',
      rejectButtonStyleClass: 'p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',
      accept: () => {
        this.promoService.deleteDiscountById(discountId).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Discount deleted successfully!'
            });
            this.fetchDiscount();
          },
          error: (error: any) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: error?.error?.title || 'Failed to delete discount'
            });
            console.error('Error deleting discount:', error);
          }
        });
      },
      reject: () => {}
    });
  }


  ngOnInit() {
    this.searchValueChanged.pipe(throttleTime(300)).subscribe((searchValue) => {
      this.queryModel.search = searchValue?.trim();
      this.fetchDiscount();
    });
  }

  fetchDiscount() {
    this.promoService.getDiscounts(this.queryModel).subscribe({
      next: (response: any) => {
        this.discountList = response.items;
        this.totalSize = response.totalCount;
        this.first = this.queryModel.pageOffset * this.queryModel.pageSize;;
      },
      error: (error: any) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: error?.error?.responseMessage || 'Failed to load discounts'
        });
        console.error('Error loading discounts:', error);
      }
    });
  }

    loadData(event: LazyLoadMeta) {
      this.queryModel = {
        ...this.commonService.getPaginationQuery(event, this.queryModel),
      };
      this.fetchDiscount();
    }

  calculateDuration(startDateTime: string, endDateTime: string): number {
    const start = new Date(startDateTime);
    const end = new Date(endDateTime);
    const durationInMilliseconds = end.getTime() - start.getTime();
    return Math.ceil(durationInMilliseconds / (1000 * 60 * 60 * 24));
  }

  showMenu(event: MouseEvent, index: number): void {
    event.stopPropagation();
    this.menuIndex = this.menuIndex === index ? null : index;
  }

  openMenu(event: MouseEvent, discount: any): void {
    event.stopPropagation();
    this.currentRequestData = discount;
    this.menuInit();
    this.menu.toggle(event);
  }

  getGalleryNames(galleries: any[]): string {
    return galleries.map(gallery => gallery.name).join(', ');
  }

  getEventNames(events: any[]): string {
    return events.map(event => event.name).join(', ');
  }

  getGalleryEventLabels(assign: any): string[][] {
    if (!assign.venueEventGalleryNames) return [];
    const labels = assign.venueEventGalleryNames.map((item: any) => item.venueEventGalleryName);
    const chunked: string[][] = [];
    for (let i = 0; i < labels.length; i +=1) {
      chunked.push(labels.slice(i, i + 1));
    }
    return chunked;
  }

}
