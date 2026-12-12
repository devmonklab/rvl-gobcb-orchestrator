import { AbstractControl, ValidationErrors, ValidatorFn, FormArray } from '@angular/forms';

export function duplicateBlockNameValidator(galleryBlocksArray: FormArray): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    if (!control.dirty) {
      return null; // Skip validation for non-dirty controls
    }
    
    const currentName = control.value?.trim();
    if (!currentName) {
      return null; // Let required validator handle empty values
    }

    // Get the current form group (block)
    const currentBlock = control.parent;
    if (!currentBlock) {
      return null;
    }

    // Count how many blocks in this gallery have the same name
    let duplicateCount = 0;
    galleryBlocksArray.controls.forEach(blockControl => {
      const blockName = blockControl.get('name')?.value?.trim();
      const isActive = blockControl.get('isActive')?.value;
      
      // Only check active blocks and compare names case-insensitively
      if (isActive && blockName && blockName.toLowerCase() === currentName.toLowerCase()) {
        duplicateCount++;
      }
    });

    // If more than one block has this name, it's a duplicate
    return duplicateCount > 1 ? { duplicateBlockName: { value: currentName } } : null;
  };
}