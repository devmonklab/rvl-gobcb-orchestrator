import { Component, OnDestroy } from '@angular/core';
import { ConfirmationService, MenuItem, MessageService } from 'primeng/api';
import { MediaConfigurationService } from '../../../services/media-configuration.service';
import { Router } from '@angular/router';
import { MediaConfigurationPageType } from '../../../models/media-configuration-type';
import { MediaDataManagerService } from '../../../services/media-data-manager.service';
import { Subject, takeUntil } from 'rxjs';

@Component({
  selector: 'app-advertisement-banner',
  standalone: false,
  templateUrl: './advertisement-banner.component.html',
  styleUrl: './advertisement-banner.component.scss'
})
export class AdvertisementBannerComponent implements OnDestroy {
  private destroy$ = new Subject<void>();
  advertisementBannerList: any;
  advertisementBannerId: any;
  loading: boolean = true;
  items: MenuItem[] = [];
  isChangingOrder = false;
  reorderEvent: any = null;

  constructor(
    private readonly mediaConfigurationService: MediaConfigurationService,
    private readonly messageService: MessageService,
    private readonly router: Router,
    private readonly confirmationService: ConfirmationService,
    private readonly mediaDataManager: MediaDataManagerService
  ) {
    this.loadData();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadData() {
    this.mediaDataManager.getLoadingState()
      .pipe(takeUntil(this.destroy$))
      .subscribe(loading => {
        this.loading = loading;
      });

    this.mediaDataManager.getDataByType(MediaConfigurationPageType.Advertisement)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any[]) => {
          this.advertisementBannerList = res;
          this.loading = false;
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.title || 'Failed.',
          });
          this.loading = false;
        }
      });
  }

  getMenuItems(advertisementBanner: any) {
    if (!advertisementBanner || !advertisementBanner.id) {
      this.messageService.add({
        severity: 'error',
        summary: 'ID Missing',
        detail: 'Layout Id undefined'
      })
      return;
    }
    this.items = [
      {
        label: 'Update',
        icon: 'pi pi-refresh',
        command: () => this.updateAdvertisementBanner(advertisementBanner.id)
      },
      {
        label: 'Delete',
        icon: 'pi pi-trash',
        command: () => this.deleteAdvertisementBanner(advertisementBanner.id)
      }
    ];
  }
  updateAdvertisementBanner(advertisementBannerId: number): void {
    this.router.navigate(['media-configuration/advertisement-banner/edit', advertisementBannerId]);
  }
  setCurrentAdvertisementBanner(advertisementBannerId: any): void {
    this.advertisementBannerId = advertisementBannerId;
  }
  deleteAdvertisementBanner(id: number) {
    this.confirmationService.confirm({
      message: 'Are you sure that you want to proceed?',
      header: 'Confirmation',
      icon: 'pi pi-exclamation-triangle',
      acceptIcon: "none",
      rejectIcon: "none",
      rejectButtonStyleClass: "p-button-text",
      accept: () => {
        this.mediaConfigurationService.deletePage(id).subscribe({
          next: (res: any) => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Advertisement Banner deleted successfully!',
            });
            this.mediaDataManager.updateLocalData({ id }, 'delete');
          },
          error: (err) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.title || 'Failed.',
            });
          }
        });
      },
      reject: () => {
        this.messageService.add({ severity: 'error', summary: 'Rejected', detail: 'You have rejected' });
      }
    });
  }

  onStatusChange(pageInfo: any) {
    this.confirmationService.confirm({
      message: 'Are you sure you want to change the active status of this advertisement banner?',
      header: 'Change Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-success p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',
      accept: () => {
        this.mediaConfigurationService.publishBanner(pageInfo.id).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Advertisement Banner status updated successfully',
            });
          },
          error: (err) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.error?.title || 'Failed to update advertisement banner status.'
            });
            pageInfo.isPublished = !pageInfo.isPublished;
          },
        });
      },
      reject: () => {
        pageInfo.isPublished = !pageInfo.isPublished;
      },
    });
  }
  onAddAdvertisementBannerClick() {
    if (this.advertisementBannerList.length >= 1) {
      this.messageService.add({
        severity: 'error',
        summary: 'Limit Reached',
        detail: 'You cannot add more than 1 advertisement banners.',
      });
      return;
    }
    this.router.navigate(['media-configuration/advertisement-banner/create']);
  }
}
