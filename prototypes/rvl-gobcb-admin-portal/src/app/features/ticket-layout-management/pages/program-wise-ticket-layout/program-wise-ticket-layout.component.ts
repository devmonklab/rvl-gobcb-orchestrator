import { Component } from '@angular/core';
import { TicketLayoutService } from '../../services/ticket-layout.service';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';

@Component({
  selector: 'app-program-wise-ticket-layout',
  standalone: false,
  templateUrl: './program-wise-ticket-layout.component.html',
  styleUrl: './program-wise-ticket-layout.component.scss'
})
export class ProgramWiseTicketLayoutComponent {
  programs: any[] = [];
  programName: string = '';
  selectedProgramId: number = 0;
  venues : any[] = [];

  constructor(
    private ticketLayoutService: TicketLayoutService,
    private readonly router: Router,
    private readonly messageService: MessageService
  ) {}

  ngOnInit() {
    this.fetchPrograms();
  }

  fetchPrograms() {
    this.ticketLayoutService.getProgram().subscribe((data: any) => {
      this.programs = data;
    });
  }

  onProgramSelect(programId: any) {
    this.selectedProgramId = programId?.id;
    this.programName = programId?.name;
    this.fetchVenues(this.selectedProgramId);
  }

  fetchVenues(programId: number) {
    this.ticketLayoutService.getVenuesByProgramId(programId).subscribe((data: any) => {
      this.venues = data;
    });
  }

  // viewVenueDetails(programId: number, venueId: number) {
  //   this.ticketLayoutService.getTicketLayoutByVenue(programId, venueId).subscribe({
  //     next: (data) => {
  //       this.router.navigate(['/ticket-layout/list'], { state: { ticketLayoutData: data } });
  //       debugger
  //     },
  //     error: (error) => {
  //       this.messageService.add({
  //         severity: 'error',
  //         summary: 'Error',
  //         detail: error?.title || 'Unable to fetch ticket layout data for the selected venue.'
  //       });        
  //     }
  //   });
  // }

  viewVenueDetails(programId: number, venueId: number) {
    this.router.navigate(['/ticket-layout/list'], { queryParams: { programId, venueId } });
  }

}
