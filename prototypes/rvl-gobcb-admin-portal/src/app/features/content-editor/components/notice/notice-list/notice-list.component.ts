import { Component, OnInit, OnDestroy } from '@angular/core';
import { MessageService, ConfirmationService, MenuItem } from 'primeng/api';
import { ActivatedRoute, Router } from '@angular/router';
import { MediaDataManagerService } from '../../../../media-configuration/services/media-data-manager.service';
import { MediaConfigurationService } from '../../../../media-configuration/services/media-configuration.service';
import { MediaConfigurationPageType } from '../../../../media-configuration/models/media-configuration-type';
import { Subject, takeUntil } from 'rxjs';
@Component({
  selector: 'app-notice-list',
  standalone: false,
  templateUrl: './notice-list.component.html',
  styleUrl: './notice-list.component.scss'
})
export class NoticeListComponent implements OnInit, OnDestroy {
  noticeList: any[] = [];
  isLoading: boolean = false;
  isChangingOrder: boolean = false;
  reorderEvent: any = null;
  private destroy$ = new Subject<void>();
  navigationItems: MenuItem[] = [];
  activeItem: MenuItem = {};

  constructor(
    private messageService: MessageService,
    private confirmationService: ConfirmationService,
    private router: Router,
    private route: ActivatedRoute,
    private mediaDataManager: MediaDataManagerService,
    private mediaConfigurationService: MediaConfigurationService
  ) { }

  ngOnInit(): void {
    this.initNavigation();
    this.loadNoticeList();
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
      },
      // {
      //   label: 'Ticket Pricing',
      //   routerLink: '/content-editor/ticket-pricing',
      // }
    ];
    this.activeItem = this.navigationItems[3];
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadNoticeList(): void {
    // Subscribe to loading state
    this.mediaDataManager.getLoadingState()
      .pipe(takeUntil(this.destroy$))
      .subscribe(loading => {
        this.isLoading = loading;
      });

    // Subscribe to notice data
    this.mediaDataManager.getDataByType(MediaConfigurationPageType.Notice)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (data: any[]) => {
          this.noticeList = data || [];
          // Sort by displayOrder
          this.noticeList.sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
          this.isLoading = false;
        },
        error: () => {
          this.noticeList = [];
          this.isLoading = false;
        }
      });
  }

  navigateToCreate(): void {
    this.router.navigate(['create'], { relativeTo: this.route });
  }

  navigateToEdit(id: number): void {
    this.router.navigate(['edit'], {
      relativeTo: this.route,
      queryParams: { id: id }
    });
  }

  deleteNotice(notice: any): void {
    this.confirmationService.confirm({
      message: `Are you sure you want to delete this notice?`,
      header: 'Delete Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: "p-button-text",
      rejectButtonStyleClass: "p-button-text",
      acceptIcon: "none",
      rejectIcon: "none",
      accept: () => {
        notice.updating = true;
        this.mediaConfigurationService.deletePage(notice.id).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Notice deleted successfully'
            });
            this.mediaDataManager.refreshData().subscribe();
          },
          error: () => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to delete notice'
            });
            notice.updating = false;
          }
        });
      }
    });
  }

  togglePublished(notice: any): void {
    // ngModel already toggled the value, so check the current state
    const intendedAction = notice.isPublished ? 'publish' : 'unpublish';

    // Check if trying to publish when 10 are already published
    if (notice.isPublished) {
      const publishedCount = this.noticeList.filter(n => n.isPublished && n.id !== notice.id).length;
      if (publishedCount >= 10) {
        setTimeout(() => {
          notice.isPublished = false;
        }, 0);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Can not publish more than 10 notices. Please unpublish an existing notice first.'
        });
        return;
      }
    }

    const confirmMessage = `Are you sure you want to change the active status of this notice?`;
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
        notice.updating = true;
        this.mediaConfigurationService.publishBanner(notice.id).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: `Notice ${notice.isPublished ? 'published' : 'unpublished'} successfully`
            });
            notice.updating = false;
          },
          error: () => {
            notice.isPublished = !notice.isPublished;
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to update notice status'
            });
            notice.updating = false;
          }
        });
      },
      reject: () => {
        notice.isPublished = !notice.isPublished;
      }
    });
  }

  onRowReorder(event: any): void {
    this.reorderEvent = event;
  }

  toggleOrderState(): void {
    if (this.reorderEvent && this.isChangingOrder) {
      let displayOrder1 = this.noticeList[this.reorderEvent.dragIndex].displayOrder;
      let displayOrder2 = this.noticeList[this.reorderEvent.dropIndex].displayOrder;
      let displayOrder3: number;

      if (displayOrder1 > displayOrder2) {
        displayOrder3 = this.reorderEvent.dropIndex > 0 ?
          this.noticeList[this.reorderEvent.dropIndex - 1].displayOrder : 0;
      } else {
        displayOrder3 = this.reorderEvent.dropIndex < this.noticeList.length - 1 ?
          this.noticeList[this.reorderEvent.dropIndex + 1].displayOrder : this.noticeList.length + 1;
      }

      this.mediaConfigurationService.updateBannerDisplayOrder(
        MediaConfigurationPageType.Notice,
        displayOrder2,
        displayOrder3
      ).subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Order updated successfully'
          });
          this.mediaDataManager.refreshData().subscribe();
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.error?.title || 'Failed to update order.'
          });
        }
      });
    }
    this.isChangingOrder = !this.isChangingOrder;
  }

}
