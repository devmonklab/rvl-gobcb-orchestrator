import { AbstractControl, ValidationErrors, ValidatorFn } from "@angular/forms";

export function noLeadingSpaceValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = control.value;
      return value && value.startsWith(' ') ? { noLeadingSpace: true } : null;
    };
  }