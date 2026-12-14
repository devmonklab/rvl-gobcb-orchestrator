import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { PromoManagementService } from '../../services/promo-management.service';
import { ActivatedRoute, Router } from '@angular/router';
import { ProgramService } from '../../../../core/services/program.service';

@Component({
  selector: 'app-create-promo',
  standalone: false,
  templateUrl: './create-promo.component.html',
  styleUrl: './create-promo.component.scss'
})
export class CreatePromoComponent {
  private readonly destroyRef = inject(DestroyRef);
  promoForm: FormGroup;
  showEventSelection: boolean = false;
  confirmationVisible: boolean = false;
  initialFormValues: any;
  isFormChanged: boolean = false;
  isUpdateMode: boolean = false;
  private _minDate: Date | null = new Date();
  hasUpdated: boolean = false;

  get minDate(): Date {
    return this._minDate || new Date('1900-01-01');
  }

  set minDate(value: Date | null) {
    this._minDate = value;
  }
  allEventObjects: any[] = [];
  allGalleryObjects: any[] = [];
  programOptions: { label: string, value: string }[] = [];
  eventOptions: { label: string, value: string }[] = [];
  galleryOptions: { label: string, value: string }[] = [];
  assignIdMap: Record<string, number> = {};
  pendingGalleryPatch: string[] | null = null;
  selectedProgramId: number = 0;

  discountTypes = [
    { label: 'Percentage', value: 'percentage' },
    { label: 'Fixed Amount', value: 'fixed' },
  ];

  assignToOptions = [
    { label: 'Event', value: 'Event' },
    { label: 'Gallery', value: 'Gallery' }
  ];

  discountAppliedToOptions = [
    { label: 'Base Price', value: 1 },
    { label: 'Discounted Price', value: 2 }
  ];

  constructor(
    private readonly fb: FormBuilder,
    private readonly confirmationService: ConfirmationService,
    private readonly promoService: PromoManagementService,
    private readonly messageService: MessageService,
    private readonly router: Router,
    private readonly route: ActivatedRoute,
    private readonly programService: ProgramService
  ) {
    this.promoForm = this.fb.group({
      promoName: ['', [Validators.required, Validators.maxLength(26)]],
      promoCode: ['', [Validators.required, Validators.maxLength(12), this.alphanumericValidator]],
      discountType: ['', Validators.required],
      discountValue: ['', [Validators.required, this.positiveIntegerValidator.bind(this), this.discountValueValidator.bind(this)]],
      dateRange: ['', Validators.required],
      totalUsage: ['', [Validators.required, this.positiveIntegerValidator.bind(this)]],
      limitPerUser: ['', [Validators.required, this.positiveIntegerValidator.bind(this)]],
      discountAppliedTo: [1, Validators.required],
      status: ['active',],
      assignTo: ['', Validators.required],
      event: [''],
      gallery: ['']
    });

    this.initialFormValues = this.promoForm.value;
    this.promoForm.valueChanges.subscribe(() => {
      this.isFormChanged = !this.isFormUnchanged();
    });

    this.route.paramMap.subscribe(params => {
      const promoCodeId = params.get('promoCodeId');
      this.isUpdateMode = !!promoCodeId;
      if (promoCodeId) {
        this.loadPromoData(promoCodeId);
      }
    });

    this.promoForm.get('discountType')?.valueChanges.subscribe(() => {
      this.promoForm.get('discountValue')?.updateValueAndValidity();
    });
  }

  hasUnsavedChanges(): boolean {
    return !this.hasUpdated && JSON.stringify(this.promoForm.value) !== JSON.stringify(this.initialFormValues);
  }

  confirmDiscardChanges(): Promise<boolean> {
    return new Promise((resolve) => {
      this.confirmationService.confirm({
        message: 'You have unsaved changes. Are you sure you want to leave?',
        header: 'Unsaved Changes',
        icon: 'pi pi-exclamation-triangle',
        accept: () => resolve(true),
        reject: () => resolve(false)
      });
    });
  }

  alphanumericValidator(control: AbstractControl): { [key: string]: boolean } | null {
    const value = control.value;
    const isValid = /^[a-zA-Z0-9]*$/.test(value);
    return isValid ? null : { 'alphanumeric': true };
  }

  loadPromoData(promoCodeId: string) {
    this.promoService.getPromoById(promoCodeId).subscribe(promo => {
      const existingStartDate = new Date(promo.startDateTime);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      this.minDate = existingStartDate < today ? existingStartDate : today;

      const discountAppliedToValue = promo.discountAppliedTo === 'BasePrice' ? 1 : 2;
      const assign = promo.assignTo[0];
      this.assignIdMap = {};
      if (assign.venueEventGalleryNames) {
        assign.venueEventGalleryNames.forEach((item: any) => {
          this.assignIdMap[`${item.eventId}-${item.galleryId}`] = item.promoCodeAssignId;
        });
      }

      this.promoService.getEventByProgramId(assign.programId).subscribe(events => {
        this.eventOptions = events.map((event: any) => ({
          label: event.name,
          value: event.id,
        }));
        this.allEventObjects = events;

        if (this.isUpdateMode && assign.venueEventGalleryNames) {
          this.galleryOptions = assign.venueEventGalleryNames.map((item: any) => ({
            label: item.venueEventGalleryName,
            value: `${item.eventId}-${item.galleryId}`
          }));
          this.promoForm.patchValue({
            gallery: assign.venueEventGalleryNames.map((item: any) => `${item.eventId}-${item.galleryId}`)
          });
        }

        this.promoForm.patchValue({
          promoName: promo.name,
          promoCode: promo.code,
          discountType: this.mapDiscountType(promo.discountType),
          discountValue: promo.discountValue,
          totalUsage: promo.totalUsageLimit,
          limitPerUser: promo.limitPerUser,
          discountAppliedTo: discountAppliedToValue,
          assignTo: assign.assignType,
          program: assign.programId,
          event: assign.events.map((event: any) => event.id),
          gallery: (assign.venueEventGalleryNames || []).map((item: any) => `${item.eventId}-${item.galleryId}`),
          dateRange: [
            this.convertToDateObject(promo.startDateTime),
            this.convertToDateObject(promo.endDateTime)
          ]
        });

        setTimeout(() => {
          this.initialFormValues = this.promoForm.value;
        }, 100);
        const eventIds = promo.assignTo[0].events.map((event: any) => event.id);
        if (eventIds.length > 0) {
          this.onEventSelect(eventIds);
        }
      });
    });
  }

  ngOnInit() {
    this.programService.programId$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(id=>{
      this.selectedProgramId = id;
      this.fetchEventsForProgram(id);
    })
    this.promoForm.get('assignTo')?.valueChanges.subscribe(assignType=>{
      const galleryControl = this.promoForm.get('gallery');
      if(assignType==='Gallery'){
        galleryControl?.setValidators([Validators.required]);
      }
      else {
        galleryControl?.clearValidators();
      }
      galleryControl?.updateValueAndValidity();
    })
    //this.fetchPrograms(); 
  }

   fetchEventsForProgram(programId: number) {
    this.promoService.getEventByProgramId(programId.toString()).subscribe({
      next: (events) => {
        this.eventOptions = events.map((event: any) => ({
          label: event.name,
          value: event.id,
        }));
        this.allEventObjects = events;
      },
      error: (error) => {
        console.error('Error fetching events:', error);
      }
    });
  }

  preventSpaces(event: KeyboardEvent): void {
    if (event.key === ' ') {
      event.preventDefault();
    }
  }

  discountValueValidator(control: AbstractControl): { [key: string]: boolean } | null {
    const value = Number(control.value);
    const discountType = this.promoForm?.get('discountType')?.value;
    if (discountType === 'percentage' && value >= 100) {
      return { 'invalidPercentage': true };
    }
    return null;
  }

  positiveIntegerValidator(control: AbstractControl): { [key: string]: boolean } | null {
    const value = control.value;
    if (value !== null && (isNaN(value) || value <= 0 || !Number.isInteger(Number(value)))) {
      return { 'positiveInteger': true };
    }
    return null;
  }

  onValueInput(event: any, controlName: string): void {
    const input = event.target;
    input.value = input.value.replace(/[^0-9]/g, '');
    this.promoForm.get(controlName)?.setValue(input.value);
  }

  preventLeadingWhitespace(event: Event, controlName: string): void {
    const input = event.target as HTMLInputElement;
    if (input.value.startsWith(' ')) {
      input.value = input.value.trimStart();
      this.promoForm.get(controlName)?.setValue(input.value);
    }
  }

  mapDiscountType(discountType: string): string {
    switch (discountType) {
      case 'Percentage':
        return 'percentage';
      case 'FixedAmount':
        return 'fixed';
      default:
        return '';
    }
  }

  showDiscardConfirmation() {
    this.confirmationVisible = true;
  }

  isFormUnchanged() {
    return JSON.stringify(this.promoForm.value) === JSON.stringify(this.initialFormValues);
  }


  onEventSelect(eventIds: number[]) {
    const selectedEvents = this.eventOptions
      .filter(event => eventIds.includes(Number(event.value)))
      .map(event => ({ id: event.value, name: event.label }));

    this.promoService.getGalleries(eventIds).subscribe({
      next: (galleries) => {
        this.galleryOptions = galleries.map((gallery: any) => {
          const event = selectedEvents.find(e => e.id === gallery.eventId);
          const eventName = event ? event.name : 'Unknown Event';
          return {
            label: `${gallery.venue.shortName}-${eventName}-${gallery.venueGalleryName}`,
            value: `${gallery.eventId}-${gallery.venueGalleryId}`,
            eventId: gallery.eventId,
            galleryId: gallery.venueGalleryId
          };
        });
        this.allGalleryObjects = galleries;
        if (this.isUpdateMode && this.pendingGalleryPatch) {
          this.promoForm.patchValue({
            gallery: this.pendingGalleryPatch
          });
          this.pendingGalleryPatch = null;
        }
      },
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: error?.error?.title || 'Error fetching galleries'
        });
      }
    });
  }
  onSubmit() {
    if (this.promoForm.valid) {
      const formValues = this.promoForm.value;
      const selectedGalleryKeys = formValues.gallery || [];
      const galleryIds: number[] = [];
      const eventIds: number[] = [];

      selectedGalleryKeys.forEach((key: string) => {
        const [eventId, galleryId] = key.split('-').map(Number);
        eventIds.push(eventId);
        galleryIds.push(galleryId);
      })
      const requestBody = {
        code: formValues.promoCode,
        name: formValues.promoName,
        programId: this.selectedProgramId,
        discountType: formValues.discountType === 'percentage' ? 1 : 2,
        discountValue: formValues.discountValue,
        startDateTime: formValues.dateRange[0],
        endDateTime: formValues.dateRange[1],
        totalUsageLimit: formValues.totalUsage,
        limitPerUser: formValues.limitPerUser,
        discountAppliedTo: formValues.discountAppliedTo,
        assignTo: [{
          assignType: this.getAssignType(formValues.assignTo),
          programId: this.selectedProgramId,
          eventIds: formValues.event || eventIds,
          galleryIds: galleryIds,
          venueEventGalleryNames: this.getVenueEventGalleryNames(selectedGalleryKeys, this.isUpdateMode ? this.assignIdMap : undefined)
        }]
      };

      this.promoService.checkExistingDiscounts(requestBody.assignTo[0].eventIds).subscribe({
        next: (response) => {
          if (response.success && response.message === "No discount found for the given event IDs.") {
            this.createOrUpdatePromo(requestBody);
          } else {
            this.confirmationService.confirm({
              message: 'A discount already exists for the selected events. Do you want to proceed?',
              header: 'Existing Discount',
              icon: 'pi pi-exclamation-triangle',
              acceptButtonStyleClass: "p-button-danger p-button-text",
              rejectButtonStyleClass: "p-button-text p-button-text",
              acceptIcon: "none",
              rejectIcon: "none",
              accept: () => {
                this.createOrUpdatePromo(requestBody);
              }
            });
          }
        },
        error: (error) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: error?.error?.title || 'Error checking existing discounts'
          });
        }
      });
    }
  }

  createOrUpdatePromo(requestBody: any) {
    const promoCodeId = this.route.snapshot.paramMap.get('promoCodeId');
    const promoOperation = this.isUpdateMode && promoCodeId
      ? this.promoService.updatePromo(promoCodeId, requestBody)
      : this.promoService.createPromo(requestBody);

    promoOperation.subscribe({
      next: (response) => {
        const successMessage = this.isUpdateMode ? 'Promo updated successfully' : 'Promo created successfully';
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: successMessage
        });
        this.hasUpdated = true;
        this.router.navigate(['/promo-management']);
      },
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: error?.error?.title
        });
      }
    });
  }

  getVenueEventGalleryNames(selectedGalleryKeys: string[], assignIdMap?: Record<string, number>): any[] {
    const result: any[] = [];
    selectedGalleryKeys.forEach((key: string) => {
    const [eventId, galleryId] = key.split('-').map(Number);
    const gallery = this.allGalleryObjects.find(g => g.venueGalleryId === galleryId);
    const event = this.allEventObjects.find(e => e.id === eventId);
    const eventName = event ? event.name : 'Unknown Event';
    const promoCodeAssignId = assignIdMap ? (assignIdMap[`${eventId}-${galleryId}`] || 0) : 0;
    result.push({
        promoCodeAssignId,
        venueId: event?.venueId,
        eventId,
        galleryId,
        venueEventGalleryName: `${gallery?.venue?.shortName || ''}-${eventName}-${gallery?.venueGalleryName || ''}`
      });
    });
    return result;
  }

  getDiscountAppliedTooltip(): string {
    const discountAppliedTo = this.promoForm.get('discountAppliedTo')?.value;
    if (discountAppliedTo === 1) {
      return 'The promo code will be applied to the original event price before deducting any system discount.';
    } else if (discountAppliedTo === 2) {
      return 'The promo code will be applied after the system discount has been deducted from the event price.For events with an existing discount, the discounted price will be used. For all other events, the promo code will apply to the base price.';
    }
    return '';
  }

  getAssignType(assignTo: string): number {
    switch (assignTo) {
      case 'Event':
        return 1;
      case 'Gallery':
        return 2;
      default:
        return 0;
    }
  }

  onDiscard() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to discard the changes?',
      header: 'Discard Chnages',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        if(this.isUpdateMode){
          this.promoForm.reset(this.initialFormValues);
        }else {
          this.promoForm.reset();
        }
      }
    });
  }

  convertToDateObject(dateTimeString: string): Date | null {
    const date = new Date(dateTimeString);
    return isNaN(date.getTime()) ? null : date;
  }

}
