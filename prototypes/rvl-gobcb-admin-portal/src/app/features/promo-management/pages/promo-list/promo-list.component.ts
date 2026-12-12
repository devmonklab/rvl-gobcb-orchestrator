import { Component, ViewChild } from '@angular/core';
import { TableLazyLoadEvent } from 'primeng/table';
import { PromoManagementService } from '../../services/promo-management.service';
import { ConfirmationService, LazyLoadMeta, MenuItem, MessageService } from 'primeng/api';
import { Menu } from 'primeng/menu';
import { Router } from '@angular/router';
import { CommonService } from '../../../../shared/services/common.service';
import { QueryModel } from '../../../../shared/models/query.model';

@Component({
  selector: 'app-promo-list',
  standalone: false,
  templateUrl: './promo-list.component.html',
  styleUrl: './promo-list.component.scss'
})
export class PromoListComponent {
  @ViewChild('menu') menu!: Menu;

  queryModel: QueryModel = new QueryModel(0, 10);
  first: number = 0;
  totalSize: number = 0;
  activePromo: number = 76;
  totalPromo: number = 90;
  totalUsed: number = 52;
  conversionRate: number = 95;
  promoList: any[] = [];
  menuItems!: MenuItem[];
  menuIndex: number | null = null;
  currentRequestData: any;

  constructor(
    private readonly promoService: PromoManagementService,
    private readonly messageService: MessageService,
    private readonly router: Router,
    private readonly commonService: CommonService,
    private readonly confirmationService: ConfirmationService
  ) {}

  menuInit() {
    this.menuItems = [
      {
          label: 'Update Promo',
          icon: 'pi pi-file-edit',
          command: () => {
            this.editPromo();
          }
        },
        {
          label: 'Delete Promo',
          icon: 'pi pi-trash',
          command: () => {
            this.confirmDelete();
          }
        }, 
    ];
  }

  editPromo(): void {
    if (this.currentRequestData) {
      const promoCodeId = this.currentRequestData.assignTo[0].promoCodeId;
      this.router.navigate(['promo-management/edit-promo', promoCodeId]);
    }
  }

  confirmDelete(): void {
    const promoCodeId = this.currentRequestData.assignTo[0].promoCodeId;
    this.confirmationService.confirm({
      message: 'Are you sure you want to delete this promo code?',
      header: 'Delete Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-danger p-button-text',
      rejectButtonStyleClass: 'p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',
      accept: () => {
        this.promoService.deletePromoCodeById(promoCodeId).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Promo code deleted successfully!'
            });
            this.fetchPromo();
          },
          error: (error: any) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: error?.error?.responseMessage || 'Failed to delete promo code'
            });
            console.error('Error deleting promo code:', error);
          }
        });
      },
      reject: () => {
        this.messageService.add({
          severity: 'info',
          summary: 'Cancelled',
          detail: 'Delete action cancelled'
        });
      }
    });
  }

  fetchPromo() {
     this.promoService.getPromoCodes(this.queryModel).subscribe({
       next: (response: any) => {
         this.promoList = response.items;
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
    this.fetchPromo();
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

  openMenu(event: MouseEvent, promoInfo: any): void {
    event.stopPropagation();
    this.currentRequestData = promoInfo;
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
    for (let i = 0; i < labels.length; i += 1) {
      chunked.push(labels.slice(i, i + 1));
    }
    return chunked;
  }

}
