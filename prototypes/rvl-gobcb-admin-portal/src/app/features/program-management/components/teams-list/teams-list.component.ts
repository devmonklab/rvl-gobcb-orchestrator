import { Component, Input } from '@angular/core';
import { ConfirmationService, LazyLoadMeta, MessageService } from 'primeng/api';
import { CommonService } from '../../../../shared/services/common.service';
import { QueryModel } from '../../../../shared/models/query.model';
import {TeamsManagementService} from '../../services/teams-management.service';
import { Router } from '@angular/router';
import { Subject, throttleTime } from 'rxjs';
import {TicketLayoutService} from '../../../ticket-layout-management/services/ticket-layout.service';
@Component({
  selector: 'app-teams-list',
  standalone: false,
  templateUrl: './teams-list.component.html',
  styleUrl: './teams-list.component.scss'
})
export class TeamsListComponent {
  @Input() programId: number = 0;
  programs: any[] = [];
  programName: string = '';
  selectedProgramId: number = 0;
  totalSize: number = 0;
    queryModel: QueryModel = new QueryModel(0, 10);
    teamList: any;
    display: boolean = false;
    image: any;
    rows: number = 5;
    first2: number = 0;
    first: number = 0;
    searchValueChanged = new Subject<string>();
    isTeamEditable: boolean = true;

    options = [
      { label: '10', value: 10 },
      { label: '50', value: 50 },
      { label: '100', value: 100 },
    ];

  constructor(
      private readonly commonService: CommonService,
      private readonly teamsManagementService: TeamsManagementService,
      private ticketLayoutService: TicketLayoutService,
      private readonly messageService: MessageService,
      private readonly confirmationService: ConfirmationService,
      private readonly router: Router
    ) { }
  ngOnInit() {
    this.fetchTeams(this.programId);
    this.checkIfTeamEditValid(this.programId);
  }

  onProgramSelect(programId: any) {
    this.selectedProgramId = programId?.id;
    this.programName = programId?.name;
    this.fetchTeams(this.selectedProgramId);
  }
  fetchTeams(programId: number) {
    this.teamsManagementService.getAllTeamsByProgramId(programId).subscribe((data: any) => {
      this.teamList = data.sort((a: any, b: any) => {
        if (a.isActive === b.isActive) {
          return a.id - b.id;
        }
        return a.isActive ? -1 : 1;
      });
    });
  }
  checkIfTeamEditValid(programId: number) {

    this.teamsManagementService.getAllEventsByProgramId(programId).subscribe(
      (dataList: any[]) => {
        const now = new Date();

        const hasExpiredEvent = dataList.some(event => {

          const endDateTime = event.endDateTime ? new Date(event.endDateTime) : null;
          const isExpired = endDateTime ? endDateTime < now : false;

          return isExpired;
        });

        const hasActiveEvent = dataList.some(event => event.isPublished === true);
        if (hasActiveEvent) {
          this.isTeamEditable = false;
        } else {
          if(hasExpiredEvent) {
            this.isTeamEditable = false;
          }
          else {
            this.isTeamEditable = true;
          }
        }
      },
      error => {
        console.error('Error fetching events:', error);
        this.isTeamEditable = true; // fallback to safe state
      }
    );
  }

  deleteEvent(teamId: any) {

    this.confirmationService.confirm({
      message: 'Are you sure you want to delete this Team?',
      header: 'Delete Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-danger p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',

      accept: () => {
        this.teamsManagementService.deleteTeams(teamId).subscribe({
          next: (res: any) => {
            this.messageService.add({
              severity: 'info',
              summary: 'Confirmed',
              detail: 'Team deleted',
            });
            this.fetchTeams(this.programId);//this.router.navigate(['/program-management/program-home', this.programId]);
          },
          error: (err) => { },
        });
      },
      reject: () => {
        // this.messageService.add({
        //   severity: 'error',
        //   summary: 'Rejected',
        //   detail: 'You have rejected',
        // });
      },
    });
  }

  onTeamStatusToggle(teamInfo: any) {
    this.confirmationService.confirm({
      message: 'Are you sure you want to change the active status of this team?',
      header: 'Change Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-success p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',
      accept: () => {
        this.teamsManagementService.toggleTeamStatus(teamInfo.id).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Team status updated successfully',
            });
          },
          error: (err) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.error?.title || 'Failed to update team status.',
            });
            teamInfo.isActive = !teamInfo.isActive;
          },
        });
      },
      reject: () => {
        teamInfo.isActive = !teamInfo.isActive;
      },
    });
  }


  reloadCurrentPage(): void {
    this.router.navigateByUrl('/', { skipLocationChange: true }).then(() => {
      this.router.navigate([`/program-management`]);
    });
  }
}
