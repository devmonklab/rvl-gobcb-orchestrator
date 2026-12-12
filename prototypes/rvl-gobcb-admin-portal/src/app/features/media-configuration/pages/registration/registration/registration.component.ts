import { Component, OnDestroy } from '@angular/core';
import { ConfirmationService, MenuItem, MessageService } from 'primeng/api';
import { MediaConfigurationService } from '../../../services/media-configuration.service';
import { Router } from '@angular/router';
import { MediaConfigurationPageType } from '../../../models/media-configuration-type';
import { MediaDataManagerService } from '../../../services/media-data-manager.service';
import { Subject, takeUntil } from 'rxjs';

@Component({
  selector: 'app-registration',
  standalone: false,
  templateUrl: './registration.component.html',
  styleUrl: './registration.component.scss'
})
export class RegistrationComponent implements OnDestroy {
  private destroy$ = new Subject<void>();
  registerList: any;
  registerId: any;
  loading: boolean = true;
  items: MenuItem[] = [];
  isChangingOrder = false;
  reorderEvent: any = null;
  isAddMode: boolean = true;
  //stateOptions: any[] = [{ label: 'Registration Image', value: true }, { label: 'Verification Method', value: false }];
  //activeTab: string = 'registration';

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

    this.mediaDataManager.getDataByType(MediaConfigurationPageType.Registration)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any[]) => {
          this.registerList = res;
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

  // ngOnInit(): void {
  //   if (this.isAddMode) {
  //     this.loadRegistrationData();
  //   } else {
  //     this.loadVerificationData();
  //   }
  // }
  getMenuItems(register: any) {
    if (!register || !register.id) {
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
        command: () => this.updateRegister(register.id)
      },
      {
        label: 'Delete',
        icon: 'pi pi-trash',
        command: () => this.deleteRegister(register.id)
      },
      {
        label: 'Duplicate',
        icon: 'pi pi-copy',
        command: () => this.onDuplicateRegister(register.id)
      }
    ];
  }
  updateRegister(registerId: number): void {
    this.router.navigate(['media-configuration/register-page/edit', registerId]);
  }
  setCurrentRegister(registerId: any): void {
    this.registerId = registerId;
  }
  deleteRegister(id: number) {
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
              detail: 'Registration Image deleted successfully!',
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

  onDuplicateRegister(registerId: any): void {
    if (this.registerList.length >= 5) {
      this.messageService.add({
        severity: 'error',
        summary: 'Limit Reached',
        detail: 'You cannot add more than 5 registration images.',
      });
      return;
    }

    this.duplicateRegister(registerId);
  }
  duplicateRegister(registerId: any): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to duplicate this registration image?',
      header: 'Duplicate Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: "p-button-text",
      rejectButtonStyleClass: "p-button-text",
      acceptIcon: "none",
      rejectIcon: "none",
      accept: () => {
        this.mediaConfigurationService.duplicateBanner(registerId).subscribe({
          next: (response) => {
            this.messageService.add({
              severity: 'success',
              summary: 'Duplicated',
              detail: 'registration image duplicated successfully.'
            });
            this.mediaDataManager.refreshData().subscribe();
          },
          error: (error) => {
            console.error('Error duplicating registration image:', error);
            this.messageService.add({
              severity: 'error',
              summary: 'Duplication Failed',
              detail: error?.error?.title || 'Failed to duplicate registration image.'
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
      message: 'Are you sure you want to change the active status of this registration image?',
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
              detail: 'Registration image status updated successfully',
            });
          },
          error: (err) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.error?.title || 'Failed to update registration image status.'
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

  onAddRegisterClick() {
    if (this.registerList.length >= 5) {
      this.messageService.add({
        severity: 'error',
        summary: 'Limit Reached',
        detail: 'You cannot add more than 5 register image.',
      });
      return;
    }
    this.router.navigate(['media-configuration/register-page/create']);
  }

  toggleOrderState() {
    if (this.reorderEvent && this.isChangingOrder) {
      let displayOrder1 = this.registerList[this.reorderEvent.dragIndex].displayOrder;
      let displayOrder2 = this.registerList[this.reorderEvent.dropIndex].displayOrder;
      let displayOrder3: number
      if (displayOrder1 > displayOrder2) {
        displayOrder3 = this.registerList[this.reorderEvent.dropIndex - 1].displayOrder;
      }
      else {
        displayOrder3 = this.registerList[this.reorderEvent.dropIndex + 1].displayOrder;
      }

      this.mediaConfigurationService.updateBannerDisplayOrder(MediaConfigurationPageType.Registration, displayOrder2, displayOrder3).subscribe({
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

  // loadRegistrationData(): void {
  //   this.loadData();
  // }

  // loadVerificationData(): void {

  // }
}
