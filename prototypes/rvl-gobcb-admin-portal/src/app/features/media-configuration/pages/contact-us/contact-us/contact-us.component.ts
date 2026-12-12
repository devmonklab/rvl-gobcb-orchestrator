import { Component, OnDestroy } from '@angular/core';
import { ConfirmationService, MenuItem, MessageService } from 'primeng/api';
import { MediaConfigurationService } from '../../../services/media-configuration.service';
import { Router } from '@angular/router';
import { MediaConfigurationPageType } from '../../../models/media-configuration-type';
import { MediaDataManagerService } from '../../../services/media-data-manager.service';
import { Subject, takeUntil } from 'rxjs';

@Component({
  selector: 'app-contact-us',
  standalone: false,
  templateUrl: './contact-us.component.html',
  styleUrl: './contact-us.component.scss'
})
export class ContactUsComponent implements OnDestroy {
  private destroy$ = new Subject<void>();
  contactUsList: any;
  contactUsId: any;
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

    this.mediaDataManager.getDataByType(MediaConfigurationPageType.Contact_Us)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any[]) => {
          this.contactUsList = res;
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

  getMenuItems(contactUs: any) {
    if (!contactUs || !contactUs.id) {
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
        command: () => this.updateContactUs(contactUs.id)
      },
      {
        label: 'Delete',
        icon: 'pi pi-trash',
        command: () => this.deleteContactUs(contactUs.id)
      }
    ];
  }
  updateContactUs(contactUsId: number): void {
    this.router.navigate(['media-configuration/contact-us/edit', contactUsId]);
  }
  setCurrentContactUs(contactUsId: any): void {
    this.contactUsId = contactUsId;
  }

  onStatusChange(pageInfo: any) {
    this.confirmationService.confirm({
      message: 'Are you sure you want to change the active status of this contact us?',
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
              detail: 'Contact Us status updated successfully',
            });
          },
          error: (err) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.error?.title || 'Failed to update contact us status.'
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
  onAddContactUsClick() {
    if (this.contactUsList.length >= 1) {
      this.messageService.add({
        severity: 'error',
        summary: 'Limit Reached',
        detail: 'You cannot add more than 1 contact us image.',
      });
      return;
    }
    this.router.navigate(['media-configuration/contact-us/create']);
  }

   deleteContactUs(id: number) {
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
              detail: 'Contact Us deleted successfully!',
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
}
