import { Component, OnDestroy } from '@angular/core';
import { ConfirmationService, MenuItem, MessageService } from 'primeng/api';
import { MediaConfigurationService } from '../../../services/media-configuration.service';
import { Router } from '@angular/router';
import { MediaConfigurationPageType } from '../../../models/media-configuration-type';
import { MediaDataManagerService } from '../../../services/media-data-manager.service';
import { Subject, takeUntil } from 'rxjs';

@Component({
  selector: 'app-graffiti-banner',
  standalone: false,
  templateUrl: './graffiti-banner.component.html',
  styleUrl: './graffiti-banner.component.scss'
})
export class GraffitiBannerComponent implements OnDestroy {
  private destroy$ = new Subject<void>();
      graffitiBannerList: any;
      graffitiBannerId: any;
      loading: boolean = true;
      items: MenuItem[]=[];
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

        this.mediaDataManager.getDataByType(MediaConfigurationPageType.Graffiti)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: (res: any[]) => {
              this.graffitiBannerList = res;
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
    
      getMenuItems(graffitiBanner:any) {
        if (!graffitiBanner || !graffitiBanner.id) {
          this.messageService.add({
            severity:'error',
            summary:'ID Missing',
            detail:'Layout Id undefined'
          })
          return;
        }
        this.items= [
          {
            label: 'Update',
            icon: 'pi pi-refresh',
            command: () => this.updateGraffitiBanner(graffitiBanner.id)
          },
          {
            label: 'Delete',
            icon: 'pi pi-trash',
            command: () => this.deleteGraffitiBanner(graffitiBanner.id)
          },
          {
            label: 'Duplicate',
            icon: 'pi pi-copy',
            command: () => this.onDuplicateGraffitiBanner(graffitiBanner.id)
          }
        ];
      }
      updateGraffitiBanner(graffitiBannerId: number): void {
        this.router.navigate(['media-configuration/graffiti-banner/edit', graffitiBannerId]);
      }
      setCurrentGraffitiBanner(graffitiBannerId: any): void {
          this.graffitiBannerId = graffitiBannerId;
      }
      deleteGraffitiBanner(id: number) {
        this.confirmationService.confirm({
          message: 'Are you sure that you want to proceed?',
          header: 'Confirmation',
          icon: 'pi pi-exclamation-triangle',
          acceptIcon:"none",
          rejectIcon:"none",
          rejectButtonStyleClass:"p-button-text",
          accept: () => {
            this.mediaConfigurationService.deletePage(id).subscribe({
              next: (res: any) => {
                this.messageService.add({
                  severity: 'success',
                  summary: 'Success',
                  detail: 'Graffiti Banner deleted successfully!',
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
              this.messageService.add({ severity: 'error', summary: 'Rejected', detail: 'You have rejected'});
          }
       });
      }

      onDuplicateGraffitiBanner(graffitiBannerId: any): void {
      if (this.graffitiBannerList.length >= 6) {
        this.messageService.add({
          severity: 'error',
          summary: 'Limit Reached',
          detail: 'You cannot add more than 6 graffiti banners.',
        });
        return;
      }

      this.duplicateGraffitiBanner(graffitiBannerId); 
  }
      duplicateGraffitiBanner(graffitiBannerId: any): void {
        this.confirmationService.confirm({
          message: 'Are you sure you want to duplicate this graffiti banner?',
          header: 'Duplicate Confirmation',
          icon: 'pi pi-info-circle',
          acceptButtonStyleClass: "p-button-text",
          rejectButtonStyleClass: "p-button-text",
          acceptIcon: "none",
          rejectIcon: "none",
          accept: () => {
            this.mediaConfigurationService.duplicateBanner(graffitiBannerId).subscribe({
              next: (response) => {
                this.messageService.add({
                  severity: 'success',
                  summary: 'Duplicated',
                  detail: 'graffiti Banner duplicated successfully.'
                });
                this.mediaDataManager.refreshData().subscribe();
              },
              error: (error) => {
                console.error('Error duplicating graffiti banner:', error);
                this.messageService.add({
                  severity: 'error',
                  summary: 'Duplication Failed',
                  detail: error?.error?.title || 'Failed to duplicate graffiti banner.'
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
        message: 'Are you sure you want to change the active status of this graffiti banner?',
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
                detail: 'Graffiti Banner status updated successfully',
              });
            },
            error: (err) => {
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: err?.error?.title || 'Failed to update graffiti banner status.'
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
          if(this.reorderEvent && this.isChangingOrder){
          let displayOrder1 = this.graffitiBannerList[this.reorderEvent.dragIndex].displayOrder;
          let displayOrder2 = this.graffitiBannerList[this.reorderEvent.dropIndex].displayOrder;
          let displayOrder3: number
          if(displayOrder1 > displayOrder2){
             displayOrder3 = this.graffitiBannerList[this.reorderEvent.dropIndex-1].displayOrder;
          }
          else{
             displayOrder3 = this.graffitiBannerList[this.reorderEvent.dropIndex+1].displayOrder;
          }
  
        this.mediaConfigurationService.updateBannerDisplayOrder(MediaConfigurationPageType.Graffiti, displayOrder2, displayOrder3).subscribe({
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
      onAddGraffitiBannerClick() {
      if (this.graffitiBannerList.length >= 6) {
        this.messageService.add({
          severity: 'error',
          summary: 'Limit Reached',
          detail: 'You cannot add more than 6 graffiti banners.',
        });
        return;
      }
      this.router.navigate(['media-configuration/graffiti-banner/create']);
    }
}
