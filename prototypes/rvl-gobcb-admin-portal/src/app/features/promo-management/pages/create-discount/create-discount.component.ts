import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { PromoManagementService } from '../../services/promo-management.service';
import { ActivatedRoute, Router } from '@angular/router';
import { ProgramService } from '../../../../core/services/program.service';

@Component({
  selector: 'app-create-discount',
  standalone: false,
  templateUrl: './create-discount.component.html',
  styleUrl: './create-discount.component.scss'
})
export class CreateDiscountComponent {
  private readonly destroyRef = inject(DestroyRef);
  discountForm: FormGroup;
  showEventSelection: boolean = false;
  confirmationVisible: boolean = false;
  initialFormValues: any;
  isFormChanged: boolean = false;
  isUpdateMode: boolean = false;
  programOptions: { label: string, value: string }[] = [];
  eventOptions: { label: string, value: string }[] = [];
  galleryOptions: { label: string, value: string }[] = [];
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
  assignIdMap: Record<string, number> = {};
  pendingGalleryPatch: number[] | null = null;
  skipInitialEventSelect: boolean = false;
  loadedVenueEventGalleryNames: any[] = [];
  selectedProgramId: number = 0;
  discountTypes = [
    { label: 'Percentage', value: 'percentage' },
    { label: 'Fixed Amount', value: 'fixed' },
  ];
  assignToOptions = [
    { label: 'Event', value: 'Event' },
    { label: 'Gallery', value: 'Gallery' }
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
    this.discountForm = this.fb.group({
      discountName: ['', [Validators.required,Validators.maxLength(26)]],
      discountType: ['', Validators.required],
      discountValue: ['', [Validators.required, this.discountValueValidator.bind(this), this.positiveIntegerValidator.bind(this)]],
      dateRange: ['', Validators.required],
      status: ['active',],
      assignTo: ['', Validators.required],
      event: ['', Validators.required],
      gallery: ['']
    }),
  
    this.discountForm.get('event')?.valueChanges.subscribe(eventIds => {
      if (eventIds && eventIds.length > 0) {
        this.onEventSelect(eventIds);
      }
    });

    this.initialFormValues = this.discountForm.value;
    this.discountForm.valueChanges.subscribe(() => {
      this.isFormChanged = !this.isFormUnchanged();
    });

    this.route.paramMap.subscribe(params => {
      const discountId = params.get('discountId');
      this.isUpdateMode = !!discountId;
      if (discountId) {
        this.loadDiscountData(discountId);
      }
    });

    this.discountForm.get('discountType')?.valueChanges.subscribe(() => {
      this.discountForm.get('discountValue')?.updateValueAndValidity();
    });
  }

  hasUnsavedChanges(): boolean {
    return !this.hasUpdated && JSON.stringify(this.discountForm.value) !== JSON.stringify(this.initialFormValues);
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

  discountValueValidator(control: AbstractControl): { [key: string]: boolean } | null {
    const value = Number(control.value);
    const discountType = this.discountForm?.get('discountType')?.value;
    if (discountType === 'percentage' && value >= 100) {
      return { 'invalidPercentage': true };
    }
    return null;
  }

  loadDiscountData(discountId: string) {
  this.promoService.getDiscountById(discountId).subscribe(discount => {
    const existingStartDate = new Date(discount.startDateTime);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    this.minDate = existingStartDate < today ? existingStartDate : today;

    if (discount && discount.discountAssigns && discount.discountAssigns.length > 0) {
      const firstAssign = discount.discountAssigns[0];
      this.assignIdMap = {};

      this.promoService.getEventByProgramId(firstAssign.programId).subscribe(() => {
        if (firstAssign.venueEventGalleryNames) {
          this.loadedVenueEventGalleryNames = firstAssign.venueEventGalleryNames;
          firstAssign.venueEventGalleryNames.forEach((item: any) => {
            this.assignIdMap[`${item.eventId}-${item.galleryId}`] = item.discountAssignId;
          });
          this.galleryOptions = firstAssign.venueEventGalleryNames.map((item: any) => ({
            label: item.venueEventGalleryName,
            value: `${item.eventId}-${item.galleryId}`
          }));
          this.discountForm.patchValue({
            gallery: firstAssign.venueEventGalleryNames.map((item: any) => `${item.eventId}-${item.galleryId}`)
          });
        }
        this.skipInitialEventSelect = this.isUpdateMode;

        this.discountForm.patchValue({
          discountName: discount.name,
          discountType: this.mapDiscountType(discount.discountType),
          discountValue: discount.discountValue,
          assignTo: firstAssign.assignType,
          program: firstAssign.programId,
          event: firstAssign.events.map((event: any) => event.id),
          dateRange: [
            this.convertToDateObject(discount.startDateTime),
            this.convertToDateObject(discount.endDateTime)
          ]
        });

        setTimeout(() => {
          this.initialFormValues = this.discountForm.value;
        }, 100);
        const eventIds = firstAssign.events.map((event: any) => event.id);
        if (eventIds.length > 0) {
          this.onEventSelect(eventIds);
        }
      });
    }
  });
}


  ngOnInit() {
    this.programService.programId$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(id=>{
      this.selectedProgramId = id;
      this.fetchEventsForProgram(id);
    })
    this.discountForm.get('assignTo')?.valueChanges.subscribe(assignType=>{
      const galleryControl = this.discountForm.get('gallery');
      if(assignType==='Gallery'){
        galleryControl?.setValidators([Validators.required]);
      }
      else {
        galleryControl?.clearValidators();
      }
      galleryControl?.updateValueAndValidity();
    })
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

  preventLeadingWhitespace(event: Event, controlName: string): void {
    const input = event.target as HTMLInputElement;
    if (input.value.startsWith(' ')) {
      input.value = input.value.trimStart();
      this.discountForm.get(controlName)?.setValue(input.value);
    }
  }

  positiveIntegerValidator(control: AbstractControl): { [key: string]: boolean } | null {
    const value = control.value;
    if (value !== null && (isNaN(value) || value <= 0 || !Number.isInteger(Number(value)))) {
      return { 'positiveInteger': true };
    }
    return null;
  }

  onValueInput(event: any): void {
    const input = event.target;
    input.value = input.value.replace(/[^0-9]/g, '');
    this.discountForm.get('discountValue')?.setValue(input.value);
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
    return JSON.stringify(this.discountForm.value) === JSON.stringify(this.initialFormValues);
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
              //value: gallery.venueGalleryId
              value: `${gallery.eventId}-${gallery.venueGalleryId}`
            };
          });
          this.allGalleryObjects = galleries;

          if (this.isUpdateMode && this.pendingGalleryPatch) {
            this.discountForm.patchValue({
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
          console.error('Error fetching galleries:', error);
        }
    });
  }

  onSubmit() {
    if (this.discountForm.valid) {
      const formValues = this.discountForm.value;
      const selectedGalleryKeys = formValues.gallery || [];
      const galleryIds: number[] = selectedGalleryKeys.map((key: string) => Number(key.split('-')[1]));
      const requestBody = {
        name: formValues.discountName,
        programId: this.selectedProgramId,
        discountType: formValues.discountType === 'percentage' ? 1 : 2,
        discountValue: formValues.discountValue,
        startDateTime: formValues.dateRange[0],
        endDateTime: formValues.dateRange[1],
        discountAssigns: [{
          assignType: this.getAssignType(formValues.assignTo),
          programId: this.selectedProgramId,
          eventIds: formValues.event,
          galleryIds: formValues.assignTo === 'Gallery' ? galleryIds : [],
          venueEventGalleryNames: this.getVenueEventGalleryNames(selectedGalleryKeys, this.isUpdateMode ? this.assignIdMap : undefined)
        }]
      };

      this.promoService.checkExistingPromos(requestBody.discountAssigns[0].eventIds).subscribe({
        next: (response) => {
          if (response.success && response.message === "No promo codes found for the given event IDs.") {
            this.createOrUpdateDiscount(requestBody);
          } else {
            this.confirmationService.confirm({
              message: 'A promo already exists for the selected events. Do you want to proceed?',
              header: 'Existing Promo',
              icon: 'pi pi-exclamation-triangle',
              acceptButtonStyleClass: "p-button-danger p-button-text",
              rejectButtonStyleClass: "p-button-text p-button-text",
              acceptIcon: "none",
              rejectIcon: "none",
              accept: () => {
                this.createOrUpdateDiscount(requestBody);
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

  createOrUpdateDiscount(requestBody: any) {
    const discountCodeId = this.route.snapshot.paramMap.get('discountId');
    const discountOperation = this.isUpdateMode && discountCodeId
      ? this.promoService.updateDiscount(discountCodeId, requestBody)
      : this.promoService.createDiscount(requestBody);

    discountOperation.subscribe({
      next: (response) => {
        const successMessage = this.isUpdateMode ? 'Discount updated successfully' : 'Discount created successfully';
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: successMessage
        });
        this.hasUpdated = true;
        this.router.navigate(['/promo-management/discount']);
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
      header: 'Discard Changes',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        if(this.isUpdateMode){
          this.discountForm.reset(this.initialFormValues);
        }else {
          this.discountForm.reset();
        }
      }
    });
  }

  getVenueEventGalleryNames(selectedGalleryKeys: string[], assignIdMap?: Record<string, number>): any[] {
     if (this.isUpdateMode && this.loadedVenueEventGalleryNames.length) {
      return this.loadedVenueEventGalleryNames.filter((item: any) =>
        selectedGalleryKeys.includes(`${item.eventId}-${item.galleryId}`)
      );
    }
    const result: any[] = [];
    selectedGalleryKeys.forEach((key: string) => {
    const [eventId, galleryId] = key.split('-').map(Number);
    const gallery = this.allGalleryObjects.find(g => g.venueGalleryId === galleryId && g.eventId === eventId);
    const event = this.allEventObjects.find(e => e.id === eventId);
    const eventName = event ? event.name : 'Unknown Event';
    const discountAssignId = assignIdMap ? (assignIdMap[`${eventId}-${galleryId}`] || 0) : 0;
    result.push({
      discountAssignId,
      venueId: event?.venueId,
      eventId,
      galleryId,
      venueEventGalleryName: `${gallery?.venue?.shortName || ''}-${eventName}-${gallery?.venueGalleryName || ''}`
    });
  });
  return result;
  }

  convertToDateObject(dateTimeString: string): Date | null {
    const date = new Date(dateTimeString);
    return isNaN(date.getTime()) ? null : date;
  }

}
