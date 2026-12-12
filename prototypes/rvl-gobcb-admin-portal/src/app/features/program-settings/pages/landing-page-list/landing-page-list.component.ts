import { Component } from '@angular/core';
import { ProgramSettingsService } from '../../services/program-settings.service';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Router } from '@angular/router';
import { Table } from 'primeng/table';

@Component({
  selector: 'app-landing-page-list',
  standalone: false,
  templateUrl: './landing-page-list.component.html',
  styleUrl: './landing-page-list.component.scss'
})
export class LandingPageListComponent {
  landingPageList: any;
  loading: boolean = true;

  constructor(
    private readonly programSettingsService: ProgramSettingsService,
    private readonly messageService: MessageService,
    private readonly router: Router,
    private readonly confirmationService: ConfirmationService
  ) {
    this.loadData();
  }

  loadData() {
    this.programSettingsService.getLandingPageList().subscribe({
      next: (res: any) => {
        this.landingPageList = res;
      },
      error: (err) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.title || 'Failed.',
        });
      }
    });
  }

  onGlobalFilter(table: Table, event: Event) {
    table.filterGlobal((event.target as HTMLInputElement).value?.trim(), 'contains');
  }

  deletePage(id: number) {
    this.confirmationService.confirm({
      message: 'Are you sure that you want to proceed?',
      header: 'Confirmation',
      icon: 'pi pi-exclamation-triangle',
      acceptIcon:"none",
      rejectIcon:"none",
      rejectButtonStyleClass:"p-button-text",
      accept: () => {
        this.programSettingsService.deletePage(id).subscribe({
          next: (res: any) => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Page deleted successfully!',
            });
            this.loadData();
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

  reloadCurrentPage(): void {
    this.router.navigateByUrl('/', { skipLocationChange: true }).then(() => {
      this.router.navigate([`/settings/landing-page`]);
    });
  }
}
