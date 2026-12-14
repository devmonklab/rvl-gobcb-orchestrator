import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { FormArray, FormBuilder, FormControl, FormGroup } from '@angular/forms';

@Component({
  selector: 'app-verification-input',
  templateUrl: './verification-input.component.html',
  styleUrls: ['./verification-input.component.scss'],
  standalone: false,
})
export class VerificationInputComponent implements OnInit {
  @Input() parentForm!: FormGroup; // Parent form group passed down
  @Output() codeComplete = new EventEmitter<string>(); // Emit when code is complete

  get controls(): FormControl[] {
    return (this.parentForm.get('code') as FormArray).controls as FormControl[];
  }

  ngOnInit(): void {
    // Add FormArray to the parent form
    const formArray = new FormArray(
      Array(6)
        .fill(null)
        .map(() => new FormControl('', { updateOn: 'change' }))
    );
    this.parentForm.setControl('code', formArray);

    // Subscribe to value changes and emit when all fields are filled
    formArray.valueChanges.subscribe((values: string[]) => {
      const code = values.join('');
      if (code.length === 6 && /^[0-9]+$/.test(code)) {
        this.codeComplete.emit(code);
      }
    });
  }

  onInputChange(event: Event, index: number): void {
    const input = event.target as HTMLInputElement;
    if (input.value.length === 1 && index < 5) {
      const nextInput = document.getElementById(`digit-${index + 1}`);
      nextInput?.focus();
    }
  }

  onKeyDown(event: KeyboardEvent, index: number): void {
    const allowedKeys = [
      'Backspace',
      'ArrowLeft',
      'ArrowRight',
      'Delete',
      'Tab',
    ];
    const isNumberKey = /^[0-9]$/.test(event.key);

    // Prevent invalid key presses
    if (
      !allowedKeys.includes(event.key) &&
      !isNumberKey &&
      !(event.ctrlKey && event.key.toLowerCase() === 'v')
    ) {
      event.preventDefault();
    }

    // Handle Ctrl+V explicitly
    if (event.ctrlKey && event.key.toLowerCase() === 'v') {
      event.preventDefault(); // Prevent default Ctrl+V behavior

      // Access clipboard data and handle paste
      navigator.clipboard
        .readText()
        .then((clipboardData) => {
          this.handlePaste(clipboardData);
        })
        .catch((err) => {
        });
    }

    // Handle backspace behavior
    if (event.key === 'Backspace') {
      const inputField = event.target as HTMLInputElement;

      if (inputField.value) {
        inputField.value = '';
        this.controls[index].setValue('', { emitEvent: true });
        event.preventDefault();
      } else if (index > 0) {
        const prevInput = document.getElementById(
          `digit-${index - 1}`
        ) as HTMLInputElement;
        prevInput?.focus();
      }
    }
  }

  onPaste(event: ClipboardEvent): void {
    event.preventDefault(); // Prevent the default paste behavior

    // Get the pasted data and handle it
    const pastedData = event.clipboardData?.getData('text') || '';
    this.handlePaste(pastedData);
  }

  // Centralized paste handling logic
  private handlePaste(pastedData: string): void {
    const cleanedData = pastedData.replace(/\D/g, ''); // Remove non-numeric characters

    if (cleanedData.length > this.controls.length) {
      return; // Ignore data longer than the required inputs
    }

    // Distribute the digits into input fields
    cleanedData.split('').forEach((digit, idx) => {
      if (this.controls[idx]) {
        this.controls[idx].setValue(digit);
        const input = document.getElementById(
          `digit-${idx}`
        ) as HTMLInputElement;
        if (input) {
          input.value = digit;
        }
      }
    });

    // Focus the next empty input or emit code if complete
    const lastFilledIndex = cleanedData.length - 1;
    if (lastFilledIndex < this.controls.length - 1) {
      const nextInput = document.getElementById(
        `digit-${lastFilledIndex + 1}`
      ) as HTMLInputElement;
      nextInput?.focus();
    } else if (cleanedData.length === this.controls.length) {
      this.codeComplete.emit(cleanedData); // Emit the complete OTP
    }
  }
}
