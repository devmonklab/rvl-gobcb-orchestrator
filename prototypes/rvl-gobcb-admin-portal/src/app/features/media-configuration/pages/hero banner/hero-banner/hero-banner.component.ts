import { Component, OnDestroy } from '@angular/core';
import { ConfirmationService, MenuItem, MessageService } from 'primeng/api';
import { Router } from '@angular/router';
import { MediaConfigurationService } from '../../../services/media-configuration.service';
import { MediaConfigurationPageType } from '../../../models/media-configuration-type';
import { MediaDataManagerService } from '../../../services/media-data-manager.service';
import { Subject, takeUntil } from 'rxjs';

@Component({
  selector: 'app-hero-banner',
  standalone: false,
  templateUrl: './hero-banner.component.html',
  styleUrl: './hero-banner.component.scss'
})
export class HeroBannerComponent implements OnDestroy {
  heroBannerList: any;
  heroBannerId: any;
  loading: boolean = true;
  items: MenuItem[] = [];
  isChangingOrder = false;
  reorderEvent: any = null;
  private destroy$ = new Subject<void>();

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

    this.mediaDataManager.getDataByType(MediaConfigurationPageType.Hero)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any[]) => {
          this.heroBannerList = res;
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

  getMenuItems(heroBanner: any) {
    if (!heroBanner || !heroBanner.id) {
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
        command: () => this.updateHeroBanner(heroBanner.id)
      },
      {
        label: 'Delete',
        icon: 'pi pi-trash',
        command: () => this.deleteHeroBanner(heroBanner.id)
      },
      {
        label: 'Duplicate',
        icon: 'pi pi-copy',
        command: () => this.onDuplicateHeroBanner(heroBanner.id)
      }
    ];
  }
  updateHeroBanner(heroBannerId: number): void {
    this.router.navigate(['media-configuration/hero-banner/edit', heroBannerId]);
  }
  setCurrentHeroBanner(heroBannerId: any): void {
    this.heroBannerId = heroBannerId;
  }
  deleteHeroBanner(id: number) {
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
              detail: 'Hero Banner deleted successfully!',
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

  onDuplicateHeroBanner(heroBannerId: any): void {
    if (this.heroBannerList.length >= 10) {
      this.messageService.add({
        severity: 'error',
        summary: 'Limit Reached',
        detail: 'You cannot add more than 10 hero banners.',
      });
      return;
    }

    this.duplicateHeroBanner(heroBannerId);
  }
  duplicateHeroBanner(heroBannerId: any): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to duplicate this hero banner?',
      header: 'Duplicate Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: "p-button-text",
      rejectButtonStyleClass: "p-button-text",
      acceptIcon: "none",
      rejectIcon: "none",
      accept: () => {
        this.mediaConfigurationService.duplicateBanner(heroBannerId).subscribe({
          next: (response) => {
            this.messageService.add({
              severity: 'success',
              summary: 'Duplicated',
              detail: 'Hero Banner duplicated successfully.'
            });
            this.mediaDataManager.refreshData().subscribe();
          },
          error: (error) => {
            console.error('Error duplicating hero banner:', error);
            this.messageService.add({
              severity: 'error',
              summary: 'Duplication Failed',
              detail: error?.error?.title || 'Failed to duplicate hero banner.'
            });
          }
        });
      },
      reject: () => {
      }
    });
  }
  onStatusChange(pageInfo: any) {
    this.confirmationService.confirm({
      message: 'Are you sure you want to change the active status of this hero banner?',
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
              detail: 'Hero Banner status updated successfully',
            });
          },
          error: (err) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.error?.title || 'Failed to update hero banner status.'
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
  onRowReorder(event: any) {
    this.reorderEvent = event;
  }
  toggleOrderState() {
    if (this.reorderEvent && this.isChangingOrder) {
      let displayOrder1 = this.heroBannerList[this.reorderEvent.dragIndex].displayOrder;
      let displayOrder2 = this.heroBannerList[this.reorderEvent.dropIndex].displayOrder;
      let displayOrder3: number
      if (displayOrder1 > displayOrder2) {
        displayOrder3 = this.heroBannerList[this.reorderEvent.dropIndex - 1].displayOrder;
      }
      else {
        displayOrder3 = this.heroBannerList[this.reorderEvent.dropIndex + 1].displayOrder;
      }

      this.mediaConfigurationService.updateBannerDisplayOrder(MediaConfigurationPageType.Hero, displayOrder2, displayOrder3).subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Order updated successfully',
          });
          this.mediaDataManager.refreshData().subscribe();
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.error?.title || 'Failed to update order.',
          });
        },
      });
    }
    this.isChangingOrder = !this.isChangingOrder;
  }
  onAddHeroBannerClick() {
    if (this.heroBannerList.length >= 10) {
      this.messageService.add({
        severity: 'error',
        summary: 'Limit Reached',
        detail: 'You cannot add more than 10 hero banners.',
      });
      return;
    }
    this.router.navigate(['media-configuration/hero-banner/create']);
  }
}
