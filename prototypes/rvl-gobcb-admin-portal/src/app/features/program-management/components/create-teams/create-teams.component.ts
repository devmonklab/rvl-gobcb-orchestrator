import { ChangeDetectorRef, Component, ElementRef, Input, OnInit, Output, ViewChild } from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import {IProgramTeamDetails} from '../../models/program-teams.model';
import {TeamsManagementService} from '../../services/teams-management.service';
import {TicketLayoutService} from '../../../ticket-layout-management/services/ticket-layout.service';
import {Program} from '../../models/program.model';
import {ProgramManagementService} from '../../services/program-management.service';

@Component({
  selector: 'app-create-teams',
  standalone: false,
  templateUrl: './create-teams.component.html',
  styleUrl: './create-teams.component.scss',
})
export class CreateTeamsComponent implements OnInit {

  teamId: any = 0;
  programs: any[] = [];
  programName: string = '';
  selectedProgramId: number = 0;
  programId: number = 0;
  programIdForEdit: number = 0;
  teamCreateForm: FormGroup | any;
  teamDetails: IProgramTeamDetails | null = null;
  teamImage: boolean = false;
  selectedImage: any;
  selectedFiles: File[] = [];
  programData: Program | undefined;
  teamList: IProgramTeamDetails[] = [];
  isTeamEditable: boolean = true;
  selectedFlagImage: File | null = null;
  flagRequired: boolean = false;


  constructor(
    private readonly messageService: MessageService,
    private readonly teamsManagementService: TeamsManagementService,
    private ticketLayoutService: TicketLayoutService,
    private readonly fb: FormBuilder,
    private readonly router: Router,
    private readonly activatedRoute: ActivatedRoute,
    private readonly cdr: ChangeDetectorRef,
    private readonly confirmationService: ConfirmationService,
    private readonly programManagementService: ProgramManagementService
  ) {}

  ngOnInit(): void {
    this.teamId = this.activatedRoute?.snapshot?.params['id'] ?? 0;
    this.programId = this.activatedRoute?.snapshot?.params['programId'] ?? 0;
    this.programIdForEdit = this.activatedRoute?.snapshot.queryParams['programIdForEdit'] ?? 0;

    this.initCreateForm();
    if (this.programId > 0) {
      this.fetchProgram(this.programId);
      this.fetchTeams(this.programId);
    }
    if (this.teamId > 0) {
      this.getTeamsById(this.teamId);
      this.checkIfTeamEditValid(this.programIdForEdit);
    }
  }
  fetchProgram(programId: any) {
    this.programManagementService.getProgramById(programId).subscribe((res: Program) => {
      this.programData = res;
    });
  }
  fetchTeams(programId: number) {
    this.teamsManagementService.getAllTeamsByProgramId(programId).subscribe((data: any) => {
      this.teamList = data;
    });
  }

  checkIfTeamEditValid(programId: number) {

    this.teamsManagementService.getAllEventsByProgramId(programId).subscribe(
    (dataList: any[]) => {
      // const hasActiveEvent = dataList.some(event => event.isPublished === true);
      // if (hasActiveEvent) {
      //   this.isTeamEditable = false;
      //   console.log('Team edit is not allowed because an active event exists.');
      //   this.teamCreateForm.disable();
      //   this.cdr.detectChanges();
      // } else {
      //   this.isTeamEditable = true;
      //   console.log('Team edit is allowed. No active events found.');
      // }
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
      if(!this.isTeamEditable) {
        this.teamCreateForm.disable();
        this.cdr.detectChanges();
      }
    },
    error => {
      console.error('Error fetching events:', error);
      this.isTeamEditable = false;
    }
  );
  }

  onProgramSelect(programId: any) {
    this.selectedProgramId = programId?.id;
    this.programName = programId?.name;
  }
  getTeamsById(teamId: number) {
    this.teamsManagementService.getTeamsById(teamId).subscribe({
      next: (res: any) => {
        this.teamDetails = res;
        this.updateForm();

        if (this.teamDetails != null) {
          this.programId = this.teamDetails.programId;
          this.fetchProgram(this.programId);
          this.fetchTeams(this.programId);
        }
      },
      error: (err) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.title ?? 'Failed',
        });
      },
    });
  }

  onTeamImageSelected(file: File | null, index: number = -1): void {
    if (index === -1) {
      this.selectedImage = file;
      this.teamImage = false;

      const logoControl = this.teamCreateForm.get('logo');
      logoControl?.setValue(file);
      logoControl?.markAsTouched();
      logoControl?.updateValueAndValidity();

      this.teamCreateForm.markAsDirty();
    }
  }
  onTeamImageRemoved() {
    this.teamCreateForm.patchValue({ logo: null });
    this.teamCreateForm.get('logo')?.markAsTouched();
    this.teamCreateForm.get('logo')?.updateValueAndValidity();

    this.teamCreateForm.markAsDirty();
  }
  noWhitespaceValidator(control: AbstractControl): ValidationErrors | null {
    const isWhitespace = (control.value || '').trim().length === 0;
    const isValid = !isWhitespace;
    return isValid ? null : { whitespace: true };
  }
  initCreateForm() {
    this.teamCreateForm = this.fb.group({
      id: [0],
      name: ['', [Validators.required, Validators.maxLength(28), this.noWhitespaceValidator]],
      shortName: ['', [Validators.required, Validators.maxLength(10), Validators.pattern(/^[^\s]+$/), this.noWhitespaceValidator]],
      logo: [null, Validators.required],
      isFlag: [false],
      flag: [null]
    }, { validators: [this.flagRequiredIfCheckedValidator()] });
  }

  flagRequiredIfCheckedValidator() {
    return (group: FormGroup): ValidationErrors | null => {
      const isFlag = group.get('isFlag')?.value;
      const flag = group.get('flag')?.value;
      if (isFlag && !flag) {
        return { flagRequired: true };
      }
      return null;
    };
  }
  updateForm() {
    this.teamCreateForm.patchValue({
      id: this.teamDetails?.id ?? '',
      name: this.teamDetails?.name ?? '',
      shortName: this.teamDetails?.shortName ?? '',
      logo: this.teamDetails?.logo ?? '',
      isFlag: this.teamDetails?.isFlag ?? false,
      flag: this.teamDetails?.flag ?? ''

    });
  }

  submit() {
    const formData = new FormData();
    formData.append('programId', this.programId.toString()); //this.teamCreateForm.get('programId')?.value);
    formData.append('name', this.teamCreateForm.get('name')?.value);
    formData.append('shortName', this.teamCreateForm.get('shortName')?.value);
    formData.append('isFlag', this.teamCreateForm.get('isFlag')?.value);
    if (this.teamCreateForm.get('isFlag')?.value && this.selectedFlagImage) {
      formData.append('flag', this.selectedFlagImage);
    }

    // const isOnlyImageUpdate =
    //   this.teamId !== 0 && this.selectedImage && !this.teamCreateForm.get('name')?.dirty && !this.teamCreateForm.get('shortName')?.dirty;

    // let valid = true;
    // if (!isOnlyImageUpdate) {

    // }
    const valid = this.validateNameAndShortName(this.teamCreateForm.get('name')?.value, this.teamCreateForm.get('shortName')?.value);
    //const valid = this.validateNameAndShortName(this.teamCreateForm.get('name')?.value, this.teamCreateForm.get('shortName')?.value)
    if (valid) {
      if (this.teamId == 0) {
        formData.append('logo', this.selectedImage);
      } else {
        if (this.selectedImage) {
          formData.append('logo', this.selectedImage);
        }
      }

      if (this.teamId == 0) {
        if (!this.selectedImage) {
          this.teamImage = true;
        }
      }
      if (!this.teamImage) {
        if (this.teamId == 0) {
          this.teamsManagementService.createTeam(formData).subscribe({
            next: (response: any) => {
              this.messageService.add({
                severity: 'success',
                summary: 'Success',
                detail: 'Team created successfully!',
              });
              this.router.navigate(['/program-management/program-home', this.programId], {
                queryParams: { tab: 2 }
              });
            },
            error: (err) => {
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: err?.error?.title || 'Failed to create team.',
              });
            },
          });
        } else {
          this.teamsManagementService.updateTeam(this.teamId, formData).subscribe({
            next: (response: any) => {
              this.messageService.add({
                severity: 'success',
                summary: 'Success',
                detail: 'Team updated successfully!',
              });
              this.router.navigate(['/program-management/program-home', this.programId], {
                queryParams: { tab: 2 }
              });
            },
            error: (error) => {
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: error?.error.title || 'Failed to update team.',
              });
            },
          });
        }
      } else {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Image required',
        });
      }
    } else {
      this.messageService.add({
        severity: 'info',
        summary: 'Rejected',
        detail: 'Team Name or Short Name must be unique for a program.',
      });
    }
  }
  // validateNameAndShortName(name: string, shortName: string): boolean {
  //   const nameExists = this.teamList.some(
  //     (team) =>
  //       team.id !== this.teamId && // <-- exclude current team
  //       (team.name ?? '').trim().toLowerCase() === name.trim().toLowerCase()
  //   );

  //   const shortNameExists = this.teamList.some(
  //     (team) =>
  //       team.id !== this.teamId && // <-- exclude current team
  //       (team.shortName ?? '').trim().toLowerCase() === shortName.trim().toLowerCase()
  //   );

  //   return !(nameExists || shortNameExists);
  // }
  validateNameAndShortName(name: string, shortName: string): boolean {
  const normalizedName = name.trim().toLowerCase();
  const normalizedShortName = shortName.trim().toLowerCase();

  for (const team of this.teamList) {
    if (team.id.toString() === this.teamId) {
      continue; // Skip the current team
    }

    const teamName = (team.name ?? '').trim().toLowerCase();
    const teamShortName = (team.shortName ?? '').trim().toLowerCase();

    if (teamName === normalizedName || teamShortName === normalizedShortName) {
      return false;
    }
  }

  return true;
}
  onFlagImageSelected(file: File | null): void {
    this.selectedFlagImage = file;
    this.flagRequired = false;
    this.teamCreateForm.get('flag')?.setValue(file);
    this.teamCreateForm.get('flag')?.markAsTouched();
    this.teamCreateForm.get('flag')?.updateValueAndValidity();

    this.teamCreateForm.markAsDirty();
  }

  onFlagImageRemoved(): void {
    this.selectedFlagImage = null;
    this.teamCreateForm.patchValue({ flag: null });
    this.teamCreateForm.get('flag')?.markAsTouched();
    this.teamCreateForm.get('flag')?.updateValueAndValidity();

    this.teamCreateForm.markAsDirty();
  }


}

