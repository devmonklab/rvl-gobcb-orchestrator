
import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators, AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { ProgramSettingsService } from '../../services/program-settings.service';
import { IProgram } from '../../../events/models/program.model';
import { MessageService } from 'primeng/api';
import { DropdownChangeEvent } from 'primeng/dropdown';

@Component({
  selector: 'app-program-settings-update',
  standalone: false,
  templateUrl: './program-settings-update.component.html',
  styleUrl: './program-settings-update.component.scss'
})
export class ProgramSettingsUpdateComponent {

  programSettingsForm: FormGroup;
  programs: IProgram[] = [];
  defaultProgramId: number = 0;

  constructor(
    private readonly settingsService: ProgramSettingsService,
    private readonly fb: FormBuilder,
    private readonly messageService: MessageService
  ) {
    this.programSettingsForm = this.fb.group({
      programId: [''],
      allowableMaximumOrderPerUser: [''],
      allowableMaximumSeatPerOrder: [''],
      ticketSellingStartFromHour: [''],
      ticketSellingStopFromHour: [''],
      ticketAvailableFromHour: [''],
      limitedAvailabilityThreshold:[null],
      ticketNumberPrefix: [''],
      vat: [''],
      isVatPercentage: [false],
      serviceCharge: [''],
      isServiceChargePercentage: [false]
    },
    { validators: this.ticketSellingHourValidator() }
  );
    this.getPrograms();
  }

  ticketSellingHourValidator(): ValidatorFn {
    return (formGroup: AbstractControl): ValidationErrors | null => {
      const startHour = formGroup.get('ticketSellingStartFromHour')?.value;
      const stopHour = formGroup.get('ticketSellingStopFromHour')?.value;

      if (startHour !== null && stopHour !== null && stopHour > startHour) {
        return { ticketSellingHourInvalid: true };
    }    
      return null;
    };
  }

  getPrograms() {
    this.settingsService.getAllPrograms().subscribe({
      next: (data: any) => {
        this.programs = data;
        if (this.programs.length > 0) {
          this.defaultProgramId = this.programs[0].id;
          this.programSettingsForm.patchValue({ programId: this.defaultProgramId });
          this.getProgramSettings(this.defaultProgramId);
        } else {
          console.warn('No programs available.');
        }
      },
      error: (err) => {
        console.error('Error fetching programs:', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load programs. Please check the backend API.',
        });
      }
    });
  }

  onProgramChange(event: DropdownChangeEvent): void {
    const selectedProgramId = event.value;
    this.defaultProgramId = Number(selectedProgramId);
    this.getProgramSettings(this.defaultProgramId);
  }

  getProgramSettings(programId: number) {
    this.settingsService.getProgramSettings(programId).subscribe({
      next: (response) => {
        this.programSettingsForm.patchValue({
          programId: response.programId,
          allowableMaximumOrderPerUser: response.allowableMaximumOrderPerUser,
          allowableMaximumSeatPerOrder: response.allowableMaximumSeatPerOrder,
          ticketSellingStartFromHour: response.ticketSellingStartFromHour,
          ticketSellingStopFromHour: response.ticketSellingStopFromHour,
          ticketAvailableFromHour: response.ticketAvailableFromHour,
          limitedAvailabilityThreshold: response.limitedAvailabilityThreshold,
          ticketNumberPrefix: response.ticketNumberPrefix,
          vat: response.vat,
          isVatPercentage: response.isVatPercentage,
          serviceCharge: response.serviceCharge,
          isServiceChargePercentage: response.isServiceChargePercentage
        });
        this.programSettingsForm.updateValueAndValidity();
      },
      error: (err) => {
        console.error('Error fetching program settings:', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load program settings. Please check the backend API.',
        });
      }
    });
  }

  updateSettings() {
    const payload = this.programSettingsForm.value;
    this.settingsService.updateProgramSettings(payload).subscribe({
      next: (response) => {
        this.programSettingsForm.patchValue(response);
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Program settings updated successfully!'
        });
      },
      error: (err) => {
        console.error('Error updating program settings', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update program settings. Please try again.'
        });
      },
    });
  }

  limitDecimalPlaces(controlName: string, decimalPlaces: number): void {
    const control = this.programSettingsForm.get(controlName);
    if (control) {
      const value = control.value;

      if (value && !isNaN(value)) {
        const formattedValue = parseFloat(value).toFixed(decimalPlaces);
        control.setValue(formattedValue);
      }
    }
  }

}
