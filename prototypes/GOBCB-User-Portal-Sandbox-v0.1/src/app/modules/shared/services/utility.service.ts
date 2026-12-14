import { Injectable } from '@angular/core';

@Injectable({
    providedIn: 'root',
})
export class UtilityService {
    noLeadingSpaceKeyDown(event: KeyboardEvent): void {
        const target = event.target as HTMLInputElement;
        if (target.value.length === 0 && event.code === 'Space') {
            event.preventDefault();
        }
    }

    onPhoneNumberKeyDown(event: KeyboardEvent): void {
        const allowedKeys = [
            'Backspace',
            'ArrowLeft',
            'ArrowRight',
            'Tab',
            'Delete',
        ];
        const controlKeys = ['c', 'v', 'a'];
        const input = event.target as HTMLInputElement;
        const cursorPosition = input.selectionStart || 0;
        const isFirstPosition = cursorPosition === 0;
        const isNumberKey = /^\d$/.test(event.key);

        const isCopyPaste =
            event.ctrlKey && controlKeys.includes(event.key.toLowerCase());

        // Prevent invalid keys
        if (
            (!allowedKeys.includes(event.key) && !isNumberKey && !isCopyPaste) || // Disallow invalid keys
            (event.key === '0' && isFirstPosition) // Disallow 0 at the first position
        ) {
            event.preventDefault();
        }
    }

    onPhoneNumberPaste(event: ClipboardEvent): string {

        const pastedData = event.clipboardData?.getData('text') || '';
        const input = event.target as HTMLInputElement;

        // Define invalid prefixes
        const invalidPrefixes = ['+', '880', '80', '0'];

        // Remove invalid prefixes
        let cleanedData = pastedData;
        for (const prefix of invalidPrefixes) {
            if (cleanedData.startsWith(prefix)) {
                cleanedData = cleanedData.slice(prefix.length);
            }
        }

        // Disallow if cleaned data contains non-numeric characters
        if (!/^\d+$/.test(cleanedData)) {
            event.preventDefault();
            return null;
        }

        // Ensure the cleaned data is exactly 10 digits
        if (cleanedData.length !== 10) {
            event.preventDefault();
            return null;
        }

        // If valid, set the cleaned value to the form control
        event.preventDefault();
        return cleanedData;
    }



}