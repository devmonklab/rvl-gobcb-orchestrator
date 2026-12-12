import { Component, OnDestroy } from '@angular/core';
import { MediaConfigurationPageType } from '../../../models/media-configuration-type';
import { Router } from '@angular/router';
import { MediaConfigurationService } from '../../../services/media-configuration.service';
import { ConfirmationService, MenuItem, MessageService } from 'primeng/api';
import { MediaDataManagerService } from '../../../services/media-data-manager.service';
import { Subject, takeUntil, combineLatest } from 'rxjs';

@Component({
  selector: 'app-gallery-page',
  standalone: false,
  templateUrl: './gallery-page.component.html',
  styleUrl: './gallery-page.component.scss'
})
export class GalleryPageComponent implements OnDestroy {
  private destroy$ = new Subject<void>();
  galleryPageList: any;
  galleryPageId: any;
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

    combineLatest([
      this.mediaDataManager.getDataByType(MediaConfigurationPageType.Gallery_Page_Segment_1),
      this.mediaDataManager.getDataByType(MediaConfigurationPageType.Gallery_Page_Segment_2)
    ])
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: ([segment1, segment2]: [any[], any[]]) => {
          this.galleryPageList = [...segment1, ...segment2];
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

  getMenuItems(galleryPage: any) {
    if (!galleryPage || !galleryPage.id) {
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
        command: () => this.updateGalleryPage(galleryPage.type)
      }
      // {
      //   label: 'Delete',
      //   icon: 'pi pi-trash',
      //   command: () => this.deleteGalleryPage(galleryPage.id)
      // },
      // {
      //   label: 'Duplicate',
      //   icon: 'pi pi-copy',
      //   command: () => this.onDuplicateGalleryPage(galleryPage.id)
      // }
    ];
  }
  updateGalleryPage(galleryPageType: string): void {
    this.router.navigate(['media-configuration/gallery-page/edit', galleryPageType]);
  }
  setCurrentGalleryPage(galleryPageId: any): void {
    this.galleryPageId = galleryPageId;
  }
  deleteGalleryPage(id: number) {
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
              detail: 'Gallery Page deleted successfully!',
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

  onRowReorder(event: any) {
    this.reorderEvent = event;
  }
  onAddGalleryPageClick() {
    this.router.navigate(['media-configuration/gallery-page/create']);
  }
}
