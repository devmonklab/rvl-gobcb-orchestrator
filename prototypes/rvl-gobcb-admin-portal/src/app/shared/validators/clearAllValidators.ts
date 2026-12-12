import { AbstractControl, FormArray, FormControl, FormGroup } from '@angular/forms';

/**
 * Recursively removes all synchronous validators from a form control or group.
 *
 * Traverses the given `AbstractControl`. If it is a `FormControl`, it calls
 * `clearValidators()` and then updates its validity state. If it is a `FormGroup`
 * or `FormArray`, this function iterates over its child controls and applies
 * the same logic to each one.
 *
 * After clearing validators, `updateValueAndValidity({ onlySelf: true, emitEvent: false })`
 * is called so the control’s validity is recalculated without emitting value‐change events.
 *
 * @param control
 *   The root `AbstractControl` (could be a `FormControl`, `FormGroup` or `FormArray`)
 *   whose validators you want to clear. All descendant controls will also have
 *   their validators removed.
 */
export function clearAllValidators(control: AbstractControl): void {
  if (control instanceof FormControl) {
    control.clearValidators();
    control.updateValueAndValidity({ onlySelf: true, emitEvent: false });
  } else if (control instanceof FormGroup || control instanceof FormArray) {
    Object.values(control.controls).forEach(child => clearAllValidators(child));
  }
}