import { AbstractControl, ValidationErrors, ValidatorFn, FormArray } from '@angular/forms';

export function duplicateLevelNameValidator(blockLevelsArray: FormArray): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    if (!control.dirty) {
      return null; // Skip validation for non-dirty controls
    }
    
    const currentName = control.value?.trim();
    if (!currentName) {
      return null; // Let required validator handle empty values
    }

    // Get the current form group (level)
    const currentLevel = control.parent;
    if (!currentLevel) {
      return null;
    }

    // Count how many levels in this block have the same name
    let duplicateCount = 0;
    blockLevelsArray.controls.forEach(levelControl => {
      const levelName = levelControl.get('name')?.value?.trim();
      const isActive = levelControl.get('isActive')?.value;
      
      // Only check active levels and compare names case-insensitively
      if (isActive && levelName && levelName.toLowerCase() === currentName.toLowerCase()) {
        duplicateCount++;
      }
    });

    // If more than one level has this name, it's a duplicate
    return duplicateCount > 1 ? { duplicateLevelName: { value: currentName } } : null;
  };
}