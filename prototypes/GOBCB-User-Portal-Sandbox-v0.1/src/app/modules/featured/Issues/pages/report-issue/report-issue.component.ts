import { Component, inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { IdentityApiService } from '@modules/core/services/api/identity-api.service';
import { User } from '@modules/featured/profile/models/user';
import { CognitoService } from '@modules/shared/services/cognito.service';
import { CreateReportIssue } from '../../models/report-issue';
import { BookingApiService } from '@modules/core/services/api/booking-api.service';
import { UserBookingOrder } from '../../../tickets/models/user-booking-order';
import { UtilityService } from '@modules/shared/services/utility.service';
import { UserProfile } from '@modules/core/models/user-profile';
import { noLeadingSpaceValidator } from '@modules/shared/validators/no-leading-space-validator';
import { LanguageService } from '@modules/shared/services/language.service';
@Component({
  selector: 'app-report-issue',
  templateUrl: './report-issue.component.html',
  styleUrls: ['./report-issue.component.scss'],
  standalone: false,
})
export class ReportIssueComponent implements OnInit {
  private readonly route: ActivatedRoute = inject(ActivatedRoute);
  private readonly router: Router = inject(Router);
  private readonly identityService: IdentityApiService = inject(IdentityApiService);
  private readonly cognitoService: CognitoService = inject(CognitoService);
  private readonly bookingApiService: BookingApiService = inject(BookingApiService);
  private readonly utility: UtilityService = inject(UtilityService);
  private readonly languageService = inject(LanguageService);

  reportIssueForm!: FormGroup;
  userBookingOrder: UserBookingOrder;
  orders = [
    { id: 1, name: 'Order #1234' },
    { id: 2, name: 'Order #5678' },
    { id: 3, name: 'Order #9101' },
  ];
  loading: any;
  reportOrderId: string;
  createReportIssue: CreateReportIssue = {
    publicOrderId: '',
    programId: 0,
    description: '',
  };
  error: any;

  constructor(private fb: FormBuilder) {}

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      this.reportOrderId = params.get('id');
    });

    this.reportIssueForm = this.fb.group({
      fullName: [''], // No validation for fullName
      email: [''], // No validation for email
      phoneNumber: [''], // No validation for phoneNumber
      selectedOrder: [''], // No validation for selectedOrder
      description: ['', [Validators.required, Validators.maxLength(600), noLeadingSpaceValidator()]], // Add maxLength validator
    });

    // Simulate API call to fetch pre-filled data
    this.fetchPreFilledData();
  }

  onIssueKeyDown(event: KeyboardEvent): void {
    this.utility.noLeadingSpaceKeyDown(event);
  }

  fetchPreFilledData(): void {
    // userBookingOrder.publicId,
    this.bookingApiService.getUserBookingOrderId(this.reportOrderId).subscribe(
      (userBookingOrder: UserBookingOrder) => {
        this.userBookingOrder = userBookingOrder;
   
          // this.userProfile = res.attributes;
          this.identityService.fetchUserProfile().subscribe(
            (profile: UserProfile) => {
              // Patch the form with the received data
              this.reportIssueForm.patchValue({
                fullName: profile.user_data.name,
                email: profile.user_data.email,
                phoneNumber: profile.user_data.phone,
                selectedOrder: userBookingOrder.orderNumber,
              });
            },
            (error) => {}
          );

      },
      (error) => {}
    );
  }

  reportIssue(): void {
    if (this.reportIssueForm.valid && !this.loading) {
      this.loading = true;
      this.createReportIssue.publicOrderId = this.userBookingOrder.publicId;
      this.createReportIssue.programId = this.userBookingOrder.programId;
      this.createReportIssue.description =
        this.reportIssueForm.get('description')?.value;
      this.bookingApiService
        .createReportIssue(this.createReportIssue)
        .subscribe({
          next: (res) => {
            if (res) {
              this.loading = false;
              const currentLang = this.languageService.getCurrentLanguage();
              this.router.navigate(['/', currentLang, 'issues']);
            }
          },
          error: (err) => {
            this.error = err.error.title;
            this.loading = false;
            setTimeout(() => {
              this.error = ''; // Change to your desired value
            }, 3000);
          },
        });
    }

  }

  onDiscard() {
    this.reportIssueForm.get('issueDescription')?.reset();
    // throw new Error('Method not implemented.');
    const currentLang = this.languageService.getCurrentLanguage();
    this.router.navigate(['/', currentLang, 'issues']);
  }
}
