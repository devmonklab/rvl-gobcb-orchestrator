import { Component, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MessageService, ConfirmationService, MenuItem } from 'primeng/api';
import { Menu } from 'primeng/menu';
import { ContentEditorService } from '../../services/content-editor.service';
import { MediaDataManagerService } from '../../../media-configuration/services/media-data-manager.service';
import { MediaConfigurationService } from '../../../media-configuration/services/media-configuration.service';
import { MediaConfigurationPageType } from '../../../media-configuration/models/media-configuration-type';
import { Subject, takeUntil } from 'rxjs';

@Component({
  selector: 'app-faq',
  standalone: false,
  templateUrl: './faq.component.html',
  styleUrls: ['./faq.component.scss']
})
export class FaqComponent implements OnInit, OnDestroy {
  @ViewChild('menu') menu!: Menu;

  faqForm: FormGroup;
  faqList: any[] = [];
  isLoading: boolean = false;
  showDialog: boolean = false;
  dialogLoading: boolean = false;
  dialogMode: 'create' | 'edit' = 'create';
  selectedFaq: any = null;
  menuItems: MenuItem[] = [];
  isChangingOrder: boolean = false;
  reorderEvent: any = null;
  paginatorRows: number = 12;
  private destroy$ = new Subject<void>();
  navigationItems: MenuItem[] = [];
  activeItem: MenuItem = {};

  constructor(
    private fb: FormBuilder,
    private messageService: MessageService,
    private confirmationService: ConfirmationService,
    private contentEditorService: ContentEditorService,
    private mediaDataManager: MediaDataManagerService,
    private mediaConfigurationService: MediaConfigurationService
  ) {
    this.faqForm = this.fb.group({
      title: ['', Validators.required],
      content: ['', Validators.required],
      isPublished: [true]
    });

    this.menuItems = [
      {
        label: 'Edit',
        icon: 'pi pi-pencil',
        command: () => this.editFaq(this.selectedFaq)
      },
      {
        label: 'Delete',
        icon: 'pi pi-trash',
        command: () => this.deleteFaq(this.selectedFaq)
      }
    ];
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  ngOnInit(): void {
    this.initNavigation();
    this.loadFaqList();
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
    this.activeItem = this.navigationItems[1];
  }

  loadFaqList(): void {
    this.mediaDataManager.getLoadingState()
      .pipe(takeUntil(this.destroy$))
      .subscribe(loading => {
        this.isLoading = loading;
      });

    this.mediaDataManager.getDataByType(MediaConfigurationPageType.FAQ)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (data: any[]) => {
          this.faqList = data || [];
          this.faqList.sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
          this.isLoading = false;
        },
        error: () => {
          this.faqList = [];
          this.isLoading = false;
        }
      });
  }

  showAddDialog(): void {
    this.dialogMode = 'create';
    this.selectedFaq = null;
    this.faqForm.reset({
      title: '',
      content: '',
      isPublished: true
    });
    this.showDialog = true;
  }

  editFaq(faq: any): void {
    this.dialogMode = 'edit';
    this.selectedFaq = faq;
    this.faqForm.patchValue({
      title: faq.title || '',
      content: faq.description || '',
      isPublished: faq.isPublished
    });
    this.showDialog = true;
  }

  hideDialog(): void {
    this.showDialog = false;
    this.selectedFaq = null;
    this.faqForm.reset();
  }

  showMenu(event: Event, faq: any): void {
    this.selectedFaq = faq;
    this.menu.toggle(event);
  }

   private getNextDisplayOrderAfterMax(): number {
    const maxOrder = this.faqList.reduce((max: number, item: any) => {
      const n = Number(item?.displayOrder);
      return Number.isFinite(n) && n > max ? n : max;
    }, 0);
    return maxOrder + 1;
  }

  saveFaq(): void {
    if (this.faqForm.valid) {
      const formValue = this.faqForm.value;
      const payload = {
        title: formValue.title,
        description: formValue.content,
        type: MediaConfigurationPageType.FAQ,
        displayOrder: this.dialogMode === 'create' ? this.getNextDisplayOrderAfterMax() : this.selectedFaq.displayOrder,
        isPublished: formValue.isPublished
      };

      this.dialogLoading = true;

      if (this.dialogMode === 'edit' && this.selectedFaq) {
        this.mediaConfigurationService.updateLandingPageImage(this.selectedFaq.id, this.createFormData(payload)).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'FAQ updated successfully'
            });
            this.mediaDataManager.refreshData().subscribe();
            this.dialogLoading = false;
            this.hideDialog();
          },
          error: () => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to update FAQ'
            });
            this.dialogLoading = false;
          }
        });
      } else {
        this.mediaConfigurationService.createLandingPageImage(this.createFormData(payload)).subscribe({
          next: (response) => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'FAQ created successfully'
            });
            this.mediaDataManager.refreshData().subscribe();
            this.dialogLoading = false;
            this.hideDialog();
          },
          error: () => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to create FAQ'
            });
            this.dialogLoading = false;
          }
        });
      }
    }
  }

  deleteFaq(faq: any): void {
    this.confirmationService.confirm({
      message: `Are you sure you want to delete "${faq.title}"?`,
      header: 'Confirm Delete',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        faq.updating = true;
        this.mediaConfigurationService.deletePage(faq.id).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'FAQ deleted successfully'
            });
            this.mediaDataManager.refreshData().subscribe();
          },
          error: () => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to delete FAQ'
            });
            faq.updating = false;
          }
        });
      }
    });
  }

  togglePublished(faq: any): void {
    const action = faq.isPublished ? 'publish' : 'unpublish';
    const actionPast = faq.isPublished ? 'published' : 'unpublished';

    this.confirmationService.confirm({
      message: `Are you sure you want to ${action} this FAQ?`,
      header: `Confirm ${action.charAt(0).toUpperCase() + action.slice(1)}`,
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: "p-button-text",
      rejectButtonStyleClass: "p-button-text",
      acceptIcon: "none",
      rejectIcon: "none",
      accept: () => {
        faq.updating = true;
        const payload = {
          title: faq.title,
          description: faq.description,
          type: MediaConfigurationPageType.FAQ,
          displayOrder: faq.displayOrder,
          isPublished: faq.isPublished
        };

        this.mediaConfigurationService.updateLandingPageImage(faq.id, this.createFormData(payload)).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: `FAQ ${actionPast} successfully`
            });
            faq.updating = false;
          },
          error: () => {
            faq.isPublished = !faq.isPublished;
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to update FAQ status'
            });
            faq.updating = false;
          }
        });
      },
      reject: () => {
        faq.isPublished = !faq.isPublished;
      }
    });
  }

  onRowReorder(event: any): void {
    this.reorderEvent = event;
  }

  toggleOrderState(): void {
    if (this.reorderEvent && this.isChangingOrder) {
      let displayOrder1 = this.faqList[this.reorderEvent.dragIndex].displayOrder;
      let displayOrder2 = this.faqList[this.reorderEvent.dropIndex].displayOrder;
      let displayOrder3: number;

      if (displayOrder1 > displayOrder2) {
        displayOrder3 = this.reorderEvent.dropIndex > 0 ?
          this.faqList[this.reorderEvent.dropIndex - 1].displayOrder : 0;
      } else {
        displayOrder3 = this.reorderEvent.dropIndex < this.faqList.length - 1 ?
          this.faqList[this.reorderEvent.dropIndex + 1].displayOrder : this.faqList.length + 1;
      }

      this.mediaConfigurationService.updateBannerDisplayOrder(
        MediaConfigurationPageType.FAQ,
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

  onPageChange(event: any): void {
    this.paginatorRows = event.rows;
  }

  private createFormData(payload: any): FormData {
    const formData = new FormData();
    formData.append('title', payload.title || '');
    formData.append('description', payload.description || '');
    formData.append('type', payload.type);
    formData.append('displayOrder', payload.displayOrder.toString());
    formData.append('isPublished', payload.isPublished.toString());
    return formData;
  }
}