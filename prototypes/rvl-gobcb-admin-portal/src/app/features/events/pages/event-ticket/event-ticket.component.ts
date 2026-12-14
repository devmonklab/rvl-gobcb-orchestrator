import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ConfirmationService, LazyLoadMeta, MessageService } from 'primeng/api';
import { CommonService } from '../../../../shared/services/common.service';
import { QueryModel } from '../../../../shared/models/query.model';
import { EventService } from '../../services/event.service';
import { Router } from '@angular/router';
import { Subject, throttleTime } from 'rxjs';
import { ProgramService } from '../../../../core/services/program.service';

@Component({
  selector: 'app-event-list',
  standalone: false,
  templateUrl: './event-ticket.component.html',
  styleUrl: './event-ticket.component.scss',
})
export class EventTicketComponent {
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
      this.eventFetch();
    });
    this.searchValueChanged.pipe(throttleTime(300)).subscribe((searchValue) => {
      this.queryModel.search = searchValue?.trim();
      this.eventFetch();
    });
  }

  eventFetch() {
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
            this.reloadCurrentPage();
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
