import { Component, inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { UtilityService } from '@modules/shared/services/utility.service';
import { noLeadingSpaceValidator } from '@modules/shared/validators/no-leading-space-validator';

@Component({
  selector: 'app-contact-form',
  templateUrl: './contact-form.component.html',
  styleUrls: ['./contact-form.component.scss'],
  standalone: false,
})
export class ContactFormComponent {
  contactForm: FormGroup;
  loading: boolean = false;
  private readonly utility: UtilityService = inject(UtilityService);
  private readonly fb: FormBuilder = inject(FormBuilder);

  ngOnInit(): void { 
    this.contactForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2), noLeadingSpaceValidator()]],
      subject: ['', [Validators.required, Validators.minLength(3), noLeadingSpaceValidator()]],
      message: ['', [Validators.required, Validators.minLength(10), noLeadingSpaceValidator()]],
    });
  }

  onKeyDown(event: KeyboardEvent): void {
    this.utility.noLeadingSpaceKeyDown(event);
  }

  onSubmit(): void {
    if (this.contactForm.valid) {
      const formData = this.contactForm.value;
      const mailtoLink = `mailto:contact@reliefvalidation.com.bd?subject=${encodeURIComponent(formData.subject)}&body=${encodeURIComponent('Name: ' + formData.name + '\n\nMessage:\n' + formData.message)}`;
      window.open(mailtoLink, '_self');
    } else {
    }
  }

  ngOnDestroy() { }
}
