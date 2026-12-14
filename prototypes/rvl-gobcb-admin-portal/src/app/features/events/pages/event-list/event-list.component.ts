import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ConfirmationService, LazyLoadMeta, MessageService, MenuItem } from 'primeng/api';
import { CommonService } from '../../../../shared/services/common.service';
import { QueryModel } from '../../../../shared/models/query.model';
import { EventService } from '../../services/event.service';
import { Router } from '@angular/router';
import { Subject, throttleTime } from 'rxjs';
import { ProgramService } from '../../../../core/services/program.service';

@Component({
  selector: 'app-event-list',
  standalone: false,
  templateUrl: './event-list.component.html',
  styleUrl: './event-list.component.scss',
})
export class EventListComponent {
  private readonly destroyRef = inject(DestroyRef);
  totalSize: number = 0;
  queryModel: QueryModel = new QueryModel(0, 10);
  eventList: any;
  display: boolean = false;
  image: any;
  rows: number = 5;
  first2: number = 0;
  first: number = 0;
  searchValueChanged = new Subject<string>();
  items: MenuItem[] = [];
  currentEvent: any;
  currentProgramId: number = 0;

  options = [
    { label: '10', value: 10 },
    { label: '50', value: 50 },
    { label: '100', value: 100 },
  ];
  constructor(
    private readonly commonService: CommonService,
    private readonly eventService: EventService,
    private readonly messageService: MessageService,
    private readonly confirmationService: ConfirmationService,
    private readonly router: Router,
    private readonly programService: ProgramService
  ) { }

  ngOnInit() {
    this.programService.programId$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(programId => {
      this.currentProgramId = programId;
      this.eventFetch();
    });

    this.searchValueChanged.pipe(throttleTime(300)).subscribe((searchValue) => {
      this.queryModel.search = searchValue?.trim();
      this.eventFetch();
    });
  }

  eventFetch() {
    if (this.currentProgramId > 0) {
      this.queryModel.programId = this.currentProgramId;
    } else {
      delete this.queryModel.programId;
      return;
    }

    this.eventService.getAllEvents(this.queryModel).subscribe({
      next: (res: any) => {
        this.first = this.queryModel.pageOffset * this.queryModel.pageSize;
        this.eventList = res.items;
        this.totalSize = res.totalCount;
      },
      error: (err: any) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err.error.responseMessage,
        });
      },
    });
  }

  loadData(event: LazyLoadMeta) {
    this.queryModel = {
      ...this.commonService.getPaginationQuery(event, this.queryModel),
    };
    this.eventFetch();
  }

  getMenuItems(eventInfo: any) {
    if (!eventInfo || !eventInfo.id) {
      this.messageService.add({
        severity: 'error',
        summary: 'ID Missing',
        detail: 'Event Id undefined'
      });
      return;
    }

    this.items = [
      {
        label: 'Duplicate',
        icon: 'pi pi-copy',
        command: () => this.duplicateEvent(eventInfo.id)
      }
    ];

    // Only add delete option if event is not published
    if (!eventInfo.isPublished) {
      this.items.push({
        label: 'Delete',
        icon: 'pi pi-trash',
        command: () => this.deleteEvent(eventInfo.id)
      });
    }
  }

  viewEventDetails(eventId: number): void {
    this.router.navigate(['/events/event-details', eventId]);
  }

  setCurrentEvent(event: any): void {
    this.currentEvent = event;
  }

  duplicateEvent(eventId: number) {
    this.confirmationService.confirm({
      message: 'Are you sure you want to duplicate this event?',
      header: 'Duplicate Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-text',
      rejectButtonStyleClass: 'p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',
      accept: () => {
        this.eventService.duplicateEvent(eventId).subscribe({
          next: (res: any) => {
            this.messageService.add({
              severity: 'success',
              summary: 'Duplicated',
              detail: 'Event duplicated successfully',
            });
            this.eventFetch();
          },
          error: (err: any) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Duplication Failed',
              detail: err?.error?.responseMessage || 'Failed to duplicate event',
            });
          },
        });
      },
      reject: () => { }
    });
  }

  deleteEvent(eventId: any) {

    this.confirmationService.confirm({
      message: 'Are you sure you want to delete this event?',
      header: 'Delete Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-danger p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',

      accept: () => {
        this.eventService.deleteEvent(eventId).subscribe({
          next: (res: any) => {
            this.messageService.add({
              severity: 'info',
              summary: 'Confirmed',
              detail: 'Event deleted',
            });
            this.eventFetch();
          },
          error: (err) => { },
        });
      },
      reject: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Rejected',
          detail: 'You have rejected',
        });
      },
    });
  }

  onToggleChange(eventInfo: any) {
    this.confirmationService.confirm({
      message: 'Are you sure you want to change the active status of this event?',
      header: 'Change Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-success p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',
      accept: () => {
        this.eventService.toggleEventStatus(eventInfo.id, eventInfo.isActive).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Event status updated successfully',
            });
          },
          error: (err) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.error?.title,
            });
            eventInfo.isActive = !eventInfo.isActive;
          },
        });
      },
      reject: () => {
        eventInfo.isActive = !eventInfo.isActive;
      },
    });
  }


  onSearch() {
    this.queryModel.pageOffset = 0;
    this.queryModel.pageSize = 10;
    this.searchValueChanged.next(this.queryModel.search);
  }

  onPageChange(event: any) {
    this.first2 = event.first;
    this.queryModel.pageSize = event.rows;
    this.loadData(event);
  }

  reloadCurrentPage(): void {
    this.router.navigateByUrl('/', { skipLocationChange: true }).then(() => {
      this.router.navigate([`/events`]);
    });
  }
}
