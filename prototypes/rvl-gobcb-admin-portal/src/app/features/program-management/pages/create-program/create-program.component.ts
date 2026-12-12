import { Component } from '@angular/core';
import {AbstractControl, FormBuilder, FormGroup, ValidationErrors, Validators} from '@angular/forms';
import {ActivatedRoute, Router} from '@angular/router';
import {MessageService} from 'primeng/api';
import {ProgramManagementService} from '../../services/program-management.service';
import {Program} from '../../models/program.model';
import {VenueManagementService} from '../../../venue-management/services/venue-management.service';
import {ProgramService} from '../../../../core/services/program.service';

@Component({
  selector: 'app-create-program',
  standalone: false,
  templateUrl: './create-program.component.html',
  styleUrl: './create-program.component.scss'
})
export class CreateProgramComponent {
  programId: number = 0;
  programForm: FormGroup | any;
  programDetails: Program | null = null;
  selectedImage: File | null = null;
  programImage: boolean = false;
  venueList: any[] = [];
  selectedVenueIds: number[] = [];
  minDate: Date = new Date();

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private messageService: MessageService,
    private programManagementService: ProgramManagementService,
    private readonly venueManagementService: VenueManagementService,
    private readonly programService: ProgramService
  ) {}

  ngOnInit(): void {
    this.programId = +this.route.snapshot.params['programId'] || 0;
    this.initForm();
    this.getVenueList();
    if (this.programId > 0) {
      this.getProgramById(this.programId);
    }
  }

  initForm() {
    this.programForm = this.fb.group({
      id: [0],
      name: ['', [Validators.required, Validators.maxLength(200), this.noWhitespaceValidator]],
      shortName: ['', [Validators.required, this.noWhitespaceValidator]],
      logo: [''],
      startDateTime: [null, Validators.required],
      endDateTime: [null, Validators.required],
    }, {
    validators: this.endDateAfterStartDateValidator
    });
  }

  getProgramById(id: number) {
    this.programManagementService.getProgramById(id).subscribe((res: Program) => {
      this.programDetails = res;
      this.updateForm();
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
  }
  onLogoSelected(file: File | null): void {
    this.selectedImage = file;
    this.programImage = false;
  }

  get isSaveDisabled(): boolean {
    return !this.selectedImage || !this.selectedVenueIds || this.selectedVenueIds.length === 0;
  }
  getVenueList(): void {
    this.venueManagementService.getVenues().subscribe({
      next: (response)=>{
        this.venueList = response.items;
      }
    })
  }

  noWhitespaceValidator(control: AbstractControl): ValidationErrors | null {
    const isWhitespace = (control.value || '').trim().length === 0;
    return !isWhitespace ? null : { whitespace: true };
  }
  onVenueSelectionChange(selectedIds: number[]) {
    this.selectedVenueIds = selectedIds;

    const selectedVenues = this.venueList.filter(v => selectedIds.includes(v.id));
  }

  formatVenueDisplayName(venue: any): string {
    if (!venue.name) return '';
    
    if (venue.updatedAt) {
      const updatedDate = new Date(venue.updatedAt);
      const formattedDate = updatedDate.toLocaleDateString('en-US', {
        month: '2-digit',
        day: '2-digit',
        year: 'numeric'
      });
      return `${venue.name} (${formattedDate})`;
    }
    
    return venue.name;
  }

  endDateAfterStartDateValidator(formGroup: AbstractControl): ValidationErrors | null {
    const start = formGroup.get('startDateTime')?.value;
    const end = formGroup.get('endDateTime')?.value;

    if (start && end && new Date(end) < new Date(start)) {
      return { endBeforeStart: true };
    }
    return null;
  }

  submit() {
    const formData = new FormData();
    formData.append('name', this.programForm.get('name')?.value);
    formData.append('shortName', this.programForm.get('shortName')?.value);
    const startDate = this.programForm.get('startDateTime')?.value;
    const endDate = this.programForm.get('endDateTime')?.value;

    if (startDate) {
      formData.append('startDateTime', new Date(startDate).toISOString());
    }
    if (endDate) {
      formData.append('endDateTime', new Date(endDate).toISOString());
    }

    if (this.programId === 0 && !this.selectedImage) {
      this.programImage = true;
    }

    if (this.programImage) {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Logo is required.',
      });
      return;
    }

    if (this.selectedImage) {
      formData.append('logo', this.selectedImage);
    }
    for (const pair of (formData as any).entries()) {
    }
    if (this.programId === 0) {
      this.programManagementService.createProgram(formData).subscribe({
        next: (response: any) => {
          const createdProgramId = response?.id;
          this.saveProgramVenues(createdProgramId);
          this.programService.notifyProgramsUpdated();
          this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Program created successfully!' });
          this.router.navigate(['/program-management']);
        },
        error: (err) => {
          this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title || 'Creation failed.' });
        },
      });
    }
    //else {
    //   this.programService.updateProgram(this.programId, formData).subscribe({
    //     next: (response: any) => {
    //       this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Program updated successfully!' });
    //       this.router.navigate(['/program-management']);
    //     },
    //     error: (err) => {
    //       this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title || 'Update failed.' });
    //     },
    //   });
    // }
  }
  saveProgramVenues(programId: number) {
    if (!this.selectedVenueIds || this.selectedVenueIds.length === 0) return;

    this.selectedVenueIds.forEach(venueId => {
      const payload = {
        id: 0,
        programId: programId,
        venueId: venueId
      };

      this.programManagementService.addProgramVenue(payload).subscribe({
        next: () => {
        },
        error: (err) => {
          console.error(`Failed to add venue ${venueId}:`, err);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: `Failed to add venue ID ${venueId}`
          });
        }
      });
    });
  }


}
