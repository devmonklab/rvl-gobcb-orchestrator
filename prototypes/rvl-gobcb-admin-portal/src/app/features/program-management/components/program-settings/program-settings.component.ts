import { Component, Input } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ProgramSettings } from '../../models/program-setting.model';
import { ProgramSettingsService } from '../../services/program-settings.service';
import { ProgramVenuesDetailsService } from '../../services/program-venues-details.service';

@Component({
  selector: 'app-program-settings',
  standalone: false,
  templateUrl: './program-settings.component.html',
  styleUrl: './program-settings.component.scss'
})
export class ProgramSettingsComponent {

  @Input() programId: number = 0;
  basePrice: number = 0;

  programSettingsForm: FormGroup | any;
  programSettings!: ProgramSettings;

  paymentGateways = [
    { name: 'DgePay', value: 1 }
    //{ name: 'SSLCommerz', value: 2 }
  ];

  constructor(
    private readonly programSettingsService: ProgramSettingsService,
    private readonly programVenuesDetailsService: ProgramVenuesDetailsService,
    private readonly fb: FormBuilder,
    private readonly messageService: MessageService
  ) { }

  ngOnInit() {
    this.getLowestBasePriceforProgram(this.programId);
    this.fetchProgramSettings(this.programId);
    this.initCreateForm();
  }
  fetchProgramSettings(programId: number) {
    this.programSettingsService.getProgramSettingsByProgramId(programId).subscribe({
      next: (res) => {
        const startText = this.formatHoursToDuration(res.ticketSellingStartFromHour);
        const stopText = this.formatHoursToDuration(res.ticketSellingStopFromHour);
        const availableText = this.formatHoursToDuration(res.ticketAvailableFromHour);

        this.programSettings = res;
        this.programSettingsForm.patchValue({
          ...res,
          ticketSellingStartFromHourText: startText,
          ticketSellingStopFromHourText: stopText,
          ticketAvailableFromHourText: availableText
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
  getLowestBasePriceforProgram(programId: number) {
    this.programVenuesDetailsService.getProgramVenueDetailsByProgramId(programId).subscribe({
      next: (res) => {
        this.basePrice = Math.min(...res.map(item => item.pricePerSeat));
      },
      error: (err) => {
        console.error('Error fetching program details:', err);
      }
    });

  }
  initCreateForm() {
    this.programSettingsForm = this.fb.group({
      programId: [''],
      paymentGateway: [1],
      allowableMaximumOrderPerUser: ['', [this.negativeValueValidator()]],
      allowableMaximumSeatPerOrder: ['', [this.negativeValueValidator()]],
      ticketSellingStartFromHourText: ['', [Validators.required, this.durationFormatValidator()]],
      ticketSellingStartFromHour: ['', [this.negativeValueValidator()]],
      ticketSellingStopFromHourText: ['', [Validators.required, this.durationFormatValidator()]],
      ticketSellingStopFromHour: ['', [this.negativeValueValidator()]],
      ticketAvailableFromHourText: ['', [Validators.required, this.durationFormatValidator()]],
      ticketAvailableFromHour: ['', [this.negativeValueValidator()]],
      limitedAvailabilityThreshold: [null, [this.negativeValueValidator()]],
      ticketNumberPrefix: [''],
      vat: ['', [this.negativeValueValidator()]],
      isVatPercentage: [false],
      isVatInclusive: [false],
      serviceCharge: ['', [this.negativeValueValidator()]],
      isServiceChargePercentage: [false]
    },
      {
        validators: [
          // this.ticketSellingHourValidator(),
          // this.ticketAvailabilityValidator(),
          this.vatValidator(),
          this.serviceChargeValidator(),
          // this.ticketPrefixValidator(),
        ]
      });
  }
  ticketSellingHourValidator(): ValidatorFn {
    return (formGroup: AbstractControl): ValidationErrors | null => {
      const startHour = formGroup.get('ticketSellingStartFromHour')?.value;
      const stopHour = formGroup.get('ticketSellingStopFromHour')?.value;

      //   if (startHour !== null && stopHour !== null && stopHour > startHour) {
      //     return { ticketSellingHourInvalid: true };
      // }
      //   return null;
      if (startHour != null && stopHour != null) {
        if (stopHour > startHour) {
          return null;
        } else if (stopHour === startHour) {
          return { sameSellingHours: true };
        }
        // else if (stopHour < startHour) {
        //   return { ticketSellingHourInvalid: true };
        // }
      }
      return null;
    };
  }

  updateSettings() {
    const formValue = this.programSettingsForm.value;

    const parsedStartHour = this.parseDurationToHours(formValue.ticketSellingStartFromHourText);
    const parsedStopHour = this.parseDurationToHours(formValue.ticketSellingStopFromHourText);
    const parsedAvailableHour = this.parseDurationToHours(formValue.ticketAvailableFromHourText);

    this.programSettingsForm.patchValue({
      ticketSellingStartFromHour: parsedStartHour,
      ticketSellingStopFromHour: parsedStopHour,
      ticketAvailableFromHour: parsedAvailableHour
    });
    const payload = this.programSettingsForm.value;
    this.programSettingsService.updateProgramSettings(payload).subscribe({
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
          detail: err?.error?.title || 'Failed to update program settings. Please try again.'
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
  ticketAvailabilityValidator(): ValidatorFn {
    return (formGroup: AbstractControl): ValidationErrors | null => {
      const availableFrom = formGroup.get('ticketAvailableFromHour')?.value;
      const startHour = formGroup.get('ticketSellingStartFromHour')?.value;

      if (availableFrom != null && startHour != null && availableFrom > startHour) {
        return { availabilityExceedsStartHour: true };
      }

      return null;
    };
  }
  vatValidator(): ValidatorFn {
    return (formGroup: AbstractControl): ValidationErrors | null => {
      const vat = parseFloat(formGroup.get('vat')?.value ?? 0);
      const isPercentage = formGroup.get('isVatPercentage')?.value;

      if (isPercentage) {
        if (vat >= 100) return { vatPercentageTooHigh: true };
      } else {
        if (vat >= this.basePrice) return { vatFlatTooHigh: true };
      }
      return null;
    };
  }
  serviceChargeValidator(): ValidatorFn {
    return (formGroup: AbstractControl): ValidationErrors | null => {
      const charge = parseFloat(formGroup.get('serviceCharge')?.value ?? 0);
      const isPercentage = formGroup.get('isServiceChargePercentage')?.value;

      if (isPercentage) {
        if (charge >= 100) return { servicePercentageTooHigh: true };
      } else {
        if (charge >= this.basePrice) return { serviceFlatTooHigh: true };
      }
      return null;
    };
  }
  ticketPrefixValidator(): ValidatorFn {
    return (formGroup: AbstractControl): ValidationErrors | null => {
      const prefixControl = formGroup.get('ticketNumberPrefix');
      let value: string = prefixControl?.value || '';

      // auto format
      const formatted = value.toUpperCase().replace(/[^A-Z]/g, '').substring(0, 5);
      if (value !== formatted) {
        prefixControl?.setValue(formatted, { emitEvent: false });
      }

      if (!/^[A-Z]{0,5}$/.test(formatted)) {
        return { ticketPrefixInvalid: true };
      }

      return null;
    };
  }

  negativeValueValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = control.value;
      if (value < 0) {
        return { negativeValue: true };
      }
      return null;
    };
  }

  durationFormatValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const pattern = /^(\d+w)?\s*(\d+d)?\s*(\d+h)?\s*(\d+m)?$/i;
      return control.value && !pattern.test(control.value) ? { invalidFormat: true } : null;
    };
  }

  parseDurationToHours(input: string): number {
    const regex = /(?:(\d+)w)?\s*(?:(\d+)d)?\s*(?:(\d+)h)?\s*(?:(\d+)m)?/i;
    const match = input.match(regex);
    if (!match) return 0;

    const weeks = parseInt(match[1] || '0', 10);
    const days = parseInt(match[2] || '0', 10);
    const hours = parseInt(match[3] || '0', 10);
    const minutes = parseInt(match[4] || '0', 10);

    return weeks * 168 + days * 24 + hours + minutes / 60;
  }

  formatHoursToDuration(hours: number | null | undefined): string {
    const validHours = hours ?? 0;

    const weeks = Math.floor(validHours / 168);
    let remainingHours = validHours % 168;

    const days = Math.floor(remainingHours / 24);
    remainingHours %= 24;

    const wholeHours = Math.floor(remainingHours);
    const minutes = Math.round((remainingHours - wholeHours) * 60);

    let result = '';
    if (weeks) result += `${weeks}w `;
    if (days) result += `${days}d `;
    if (wholeHours) result += `${wholeHours}h `;
    if (minutes) result += `${minutes}m`;

    return result.trim() || '0h';
  }
}
