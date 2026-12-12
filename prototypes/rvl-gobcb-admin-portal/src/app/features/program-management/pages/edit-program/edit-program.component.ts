import { Component, Input, OnInit } from '@angular/core';
import {AbstractControl, FormBuilder, FormGroup, ValidationErrors, Validators} from '@angular/forms';
import {MessageService} from 'primeng/api';
import {ProgramManagementService} from '../../services/program-management.service';
import {Program} from '../../models/program.model';
import { TicketLayoutService } from '../../services/ticket-layout.service';
@Component({
  selector: 'app-edit-program',
  standalone: false,
  templateUrl: './edit-program.component.html',
  styleUrl: './edit-program.component.scss'
})
export class EditProgramComponent implements OnInit {
  @Input() programId: number = 0;
  programForm: FormGroup | any;
  programDetails: Program | null = null;
  programImage: boolean = false;
  venues : any[] = [];
  eventsMaxEndDate: Date | null = null;

  constructor(
    private fb: FormBuilder,
    private messageService: MessageService,
    private programService: ProgramManagementService,
    private ticketLayoutService: TicketLayoutService
  ) {}

  ngOnInit(): void {
    this.initForm();
    if (this.programId > 0) {
      this.getProgramById(this.programId);
    }
  }

  initForm() {
    this.programForm = this.fb.group({
      id: [0],
      name: [''],
      shortName: [''],
      logo: [''],
      startDateTime: [null],
      endDateTime: [null, Validators.required],
    }, {
    validators: this.endDateAfterStartDateValidator
    });
  }

  getProgramById(id: number) {
    this.programService.getProgramById(id).subscribe((res: Program) => {
      this.programDetails = res;
      this.updateForm();
      this.loadProgramVenues(id);
      this.geteventsByProgramId(id);
    });
  }
  geteventsByProgramId(id: number) {
    this.programService.getEventsByProgramId(id).subscribe((res: any[]) => {
      if (res && res.length > 0) {
        this.eventsMaxEndDate = res
          .map(e => new Date(e.endDateTime))
          .reduce((max, curr) => curr > max ? curr : max);
      } else {
        this.eventsMaxEndDate = null as any;
      }
    });
  }

  loadProgramVenues(programId: number) {
    this.ticketLayoutService.getVenuesByProgramId(programId).subscribe((data: any) => {
        this.venues = data;
        //this.selectedVenueIds = data.map((v: any) => v.id);
      });
  }

  updateForm() {
    this.programForm.patchValue({
      id: this.programDetails?.id ?? '',
      name: this.programDetails?.name ?? '',
      shortName: this.programDetails?.shortName ?? '',
      logo: this.programDetails?.logo ?? '',
      startDateTime: this.programDetails?.startDateTime ? new Date(this.programDetails.startDateTime) : null,
      endDateTime: this.programDetails?.endDateTime ? new Date(this.programDetails.endDateTime) : null,
    });

    // Disable all fields except endDateTime
    this.programForm.get('name')?.disable();
    this.programForm.get('shortName')?.disable();
    this.programForm.get('logo')?.disable();
    this.programForm.get('startDateTime')?.disable();
  }

  onLogoSelected(file: File | null): void {
    // Logo selection disabled in edit mode
  }

  getVenueNames(): string {
    return this.venues.map(v => v.name).join(', ');
  }

  endDateAfterStartDateValidator = (formGroup: AbstractControl): ValidationErrors | null => {
    const start = formGroup.get('startDateTime')?.value;
    const end = formGroup.get('endDateTime')?.value;

    if (start && end && new Date(end) < new Date(start)) {
      return { endBeforeStart: true };
    }

    if (end && this.eventsMaxEndDate && new Date(end) < this.eventsMaxEndDate) {
      return { endBeforeMaxEvent: true };
    }

    return null;
  }

  submit() {
    if (!this.programDetails) return;

    const formData = new FormData();
    // Use original values from programDetails for read-only fields
    formData.append('name', this.programDetails.name);
    formData.append('shortName', this.programDetails.shortName);

    // Use original start date
    if (this.programDetails.startDateTime) {
      formData.append('startDateTime', new Date(this.programDetails.startDateTime).toISOString());
    }

    // Only the end date is editable
    const endDate = this.programForm.get('endDateTime')?.value;
    if (endDate) {
      formData.append('endDateTime', new Date(endDate).toISOString());
    }

    this.programService.updateProgram(this.programId, formData).subscribe({
      next: (response: any) => {
        this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Program end date updated successfully!' });
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title || 'Update failed.' });
      },
    });
  }
}
