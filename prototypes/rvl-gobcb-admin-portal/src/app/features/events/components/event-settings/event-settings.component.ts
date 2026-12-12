import { Component, Input, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { EventSettingsService } from '../../services/event-settings.service';

@Component({
  selector: 'app-event-settings',
  standalone: false,
  templateUrl: './event-settings.component.html',
  styleUrl: './event-settings.component.scss'
})
export class EventSettingsComponent implements OnInit {
  @Input() eventId: number = 0;
  eventSettingsForm: FormGroup;

  paymentGateways = [
    { name: 'DgePay', value: 1 }
    //{ name: 'SSLCommerz', value: 2 }
  ];

  constructor(
    private readonly settingsService: EventSettingsService,
    private readonly fb: FormBuilder,
    private readonly messageService: MessageService
  ) {
    this.eventSettingsForm = this.fb.group({
      programId: [''],
      paymentGateway: [{ value: 1 }], // Default to DgePay(SSLCommerz is currently disabled)
      allowableMaximumOrderPerUser: [{ value: '', disabled: true }],
      allowableMaximumSeatPerOrder: [{ value: '', disabled: true }],
      ticketSellingStartFromHourText: ['', [Validators.required, this.durationFormatValidator()]],
      ticketSellingStartFromHour: [''],
      ticketSellingStopFromHourText: ['', [Validators.required, this.durationFormatValidator()]],
      ticketSellingStopFromHour: [''],
      ticketAvailableFromHourText: ['', [Validators.required, this.durationFormatValidator()]],
      ticketAvailableFromHour: [''],
      limitedAvailabilityThreshold: [{ value: null, disabled: true }],
      ticketNumberPrefix: [{ value: '', disabled: true }],
      vat: [{ value: '', disabled: true }],
      isVatPercentage: [{ value: false, disabled: true }],
      serviceCharge: [{ value: '', disabled: true }],
      isServiceChargePercentage: [{ value: false, disabled: true }],
      isVatInclusive: [false]
    }
    );
  }
  ngOnInit(): void {
    this.getEventSettings(this.eventId);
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

  getEventSettings(eventId: number) {
    this.settingsService.getEventSettings(eventId).subscribe({
      next: (response) => {
        const startText = this.formatHoursToDuration(response.ticketSellingStartFromHour);
        const stopText = this.formatHoursToDuration(response.ticketSellingStopFromHour);
        const availableText = this.formatHoursToDuration(response.ticketAvailableFromHour);

        this.eventSettingsForm.patchValue({
          ...response,
          ticketSellingStartFromHourText: startText,
          ticketSellingStopFromHourText: stopText,
          ticketAvailableFromHourText: availableText
        });

        this.eventSettingsForm.updateValueAndValidity();
      },
      error: (err) => {
        console.error('Error fetching event settings:', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load event settings. Please check the backend API.',
        });
      }
    });
  }


  updateSettings() {
    const formValue = this.eventSettingsForm.getRawValue();

    const parsedStartHour = this.parseDurationToHours(formValue.ticketSellingStartFromHourText);
    const parsedStopHour = this.parseDurationToHours(formValue.ticketSellingStopFromHourText);
    const parsedAvailableHour = this.parseDurationToHours(formValue.ticketAvailableFromHourText);

    this.eventSettingsForm.patchValue({
      ticketSellingStartFromHour: parsedStartHour,
      ticketSellingStopFromHour: parsedStopHour,
      ticketAvailableFromHour: parsedAvailableHour
    });

    const payload = {
      ...this.eventSettingsForm.getRawValue(),
      eventId: this.eventId
    };

    this.settingsService.updateEventSettings(this.eventId, payload).subscribe({
      next: (response) => {
        this.eventSettingsForm.patchValue(response);
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Event settings updated successfully!'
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
    const control = this.eventSettingsForm.get(controlName);
    if (control) {
      const value = control.value;
      if (value && !isNaN(value)) {
        const formattedValue = parseFloat(value).toFixed(decimalPlaces);
        control.setValue(formattedValue);
      }
    }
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
