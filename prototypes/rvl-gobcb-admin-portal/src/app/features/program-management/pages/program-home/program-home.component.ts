import { Component } from '@angular/core';
import {ProgramManagementService} from '../../services/program-management.service';
import {Program, Venue} from '../../models/program.model';
import {ActivatedRoute} from '@angular/router';

@Component({
  selector: 'app-program-home',
  standalone: false,
  templateUrl: './program-home.component.html',
  styleUrl: './program-home.component.scss'
})
export class ProgramHomeComponent {

  programData: Program | undefined;
  programId: number = 0;
  venues: string[] = [];
  activeTabIndex = 0;

  constructor(
    private readonly programManagementService: ProgramManagementService,
    private readonly activatedRoute: ActivatedRoute
  ) {}

  ngOnInit() {
    this.programId = this.activatedRoute?.snapshot?.params['id'] ?? 0;
    this.fetchProgram();
    this.fetchVenues();
    this.activatedRoute.queryParams.subscribe(params => {
      const tab = +params['tab'];
      if (!isNaN(tab)) {
        this.activeTabIndex = tab;
      }
    });
  }
  fetchProgram() {
    this.programManagementService.getProgramById(this.programId).subscribe((res: Program) => {
      this.programData = res;
    });
  }
  fetchVenues() {
    this.programManagementService.getVenusByProgramId(this.programId).subscribe((res: Venue[]) => {
      this.venues = res.map(venue => `${venue.name}, ${venue.location}.`);
    });
  }
}
