import { ChangeDetectorRef, Component, EventEmitter, Input, OnInit, Output, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { EventService } from '../../services/event.service';
import { IVenue } from '../../models/venue.model';
import { IProgram } from '../../models/program.model';
import { DatePipe } from '@angular/common';
import { IEventDetails } from '../../models/event-details.model';
import { Observable, tap } from 'rxjs';
import { ProgramSettingsService } from '../../../program-management/services/program-settings.service';
import { ProgramService } from '../../../../core/services/program.service';
enum SegmentType {
  Sport = 'Sport',
  Concert = 'Concert',
}

@Component({
  selector: 'app-event-create',
  standalone: false,
  templateUrl: './event-create.component.html',
  styleUrls: ['./event-create.component.scss'],
})
export class EventCreateComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  @Input() eventId: any = 0;
  @Output() eventData = new EventEmitter<any | null>();

  eventImage: boolean = false;
  teams: any[] = [];
  eventCreateForm: FormGroup | any;
  minDate: Date = new Date();
  minSegmentStartDate: any = new Date();
  maxSegmentStartDate: any = new Date();
  minSegmentDate: any = new Date();
  maxSegmentDate: any = new Date();
  selectedEventCoverImage: File | null = null;
  selectedFiles: File[] = [];
  minEndDate: Date = new Date();
  minSegmentEndDate: Date = new Date();
  maxSegmentEndDate: Date = new Date();
  formattedDate: any;
  previewEventCoverImage: string | ArrayBuffer | null = null;
  programs: IProgram[] = [];
  venues: IVenue[] = [];
  segmentTypes = Object.entries(SegmentType).map(([key, value]) => ({ label: key, value }));
  eventDetails: IEventDetails | null = null;
  showDropdown: boolean = false;
  isFormSubmitted: boolean = false;
  isPublished: boolean = false;
  isSaveDraftEnabled: boolean = false;
  selectedProgramId: number = 0;
  isLoadingVenues: boolean = false;
  private wasOriginallyDuplicate: boolean = false;

  constructor(
    private readonly messageService: MessageService,
    private readonly eventService: EventService,
    private readonly programSettingsService: ProgramSettingsService,
    private readonly fb: FormBuilder,
    private readonly router: Router,
    private readonly datePipe: DatePipe,
    private readonly cdr: ChangeDetectorRef,
    private readonly confirmationService: ConfirmationService,
    private readonly programService: ProgramService
  ) { }

  ngOnInit(): void {
    this.cleanExpiredDuplicateMarks();
    this.formattedDate = this.datePipe.transform(this.minEndDate, 'MM/dd/yyyy hh:mm:ss a');
    this.minDate.setSeconds(0);
    this.minDate.setMinutes(this.minDate.getMinutes() + 10);
    this.initCreateForm();

    if (this.eventId > 0) {
      this.getEventById(this.eventId);
    } else {
      this.addSegment();
    }
    this.programService.programId$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(id => {
      this.selectedProgramId = id;
      this.loadVenues(id);
      this.getTeamsByProgram(id);
    });
  }

  loadVenues(programId: number) {
    this.isLoadingVenues = true;
    this.getVenuesByProgram(programId).subscribe({
      next: (venues) => {
        this.venues = venues;
        this.eventCreateForm.patchValue({ venueId: null });
        this.isLoadingVenues = false;
      },
      error: (err: any) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.title ?? 'Failed to fetch venues',
        });
        this.isLoadingVenues = false;
      }
    });
  }


  onTeamSelect(team: any, teamIndex: number, segmentIndex: number): void {
    const segment = this.getSegment(segmentIndex);
    const team1 = segment.get('team1Id')?.value;
    const team2 = segment.get('team2Id')?.value;
    if (teamIndex === 1) {
      if (team2 && team2.id === team.id) {
        this.messageService.add({
          severity: 'warn',
          summary: 'Duplicate Team Selection',
          detail: 'This team is already selected in Team 2.',
        });
        segment.patchValue({ team1Id: null, team1Logo: '' });
        return;
      }
      segment.patchValue({ team1Logo: team?.logo || null, team1Id: team || null });
    } else if (teamIndex === 2) {
      if (team1 && team1.id === team.id) {
        this.messageService.add({
          severity: 'warn',
          summary: 'Duplicate Team Selection',
          detail: 'This team is already selected in Team 1.',
        });
        segment.patchValue({ team2Id: null, team2Logo: '' });
        return;
      }
      segment.patchValue({ team2Logo: team?.logo || null, team2Id: team || null });
    }
  }

  addSegment() {
    this.formArray.push(this.initSegment());
  }

  removeSegment(index: number) {
    if (index == 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Minimum one segment is required',
      });
      return;
    }
    this.formArray.removeAt(index);
  }

  onSegmentTypeChange(event: any, index: number): void {
    const segments = this.formArray;
    const segment = segments.at(index) as FormGroup;
    segment.patchValue({ segmentType: event.value });
  }

  isValidateImage() {
    let isValid = true;
    if (this.eventId == 0 && !this.selectedEventCoverImage) {
      this.eventImage = true;
    }

    const segments = this.eventCreateForm.get('segments')?.value;
    segments.forEach((segment: any, index: number) => {
      const seg = this.getSegment(index);
      if (segment.id == 0 && segment.bannerImageFile == null) {
        seg.patchValue({
          hasImage: true,
        });
        isValid = false;
      }
    });

    return isValid || this.eventImage;
  }

  get isImageUploadValid(): boolean {
    const hasEventImage =
      !!this.selectedEventCoverImage ||
      !!this.eventDetails?.eventCoverImage;

    const segments = this.formArray.value;
    const allSegmentsHaveImage = segments.every(
      (segment: any, i: number) =>
        !!segment.bannerImageFile ||
        !!segment.bannerImage ||
        !!this.eventDetails?.segments?.[i]?.bannerImage
    );
    return hasEventImage && allSegmentsHaveImage;
  }

  onEventImageRemoved(index?: number): void {
    if (index === undefined) {
      this.selectedEventCoverImage = null;
      if (this.eventDetails) {
        this.eventDetails.eventCoverImage = '';
      }
    } else {
      const segment = this.getSegment(index);
      segment.patchValue({ bannerImage: '', bannerImageFile: null });
      if (this.eventDetails?.segments?.[index]) {
        this.eventDetails.segments[index].bannerImage = '';
      }
    }
  }

  submitEvent() {
    this.validateEventSegmentDateRules();
    if (this.eventDetails?.isPublished ? true : this.eventCreateForm.valid && this.isValidateImage()) {
      let eventStartDate = new Date(this.eventCreateForm.get('startDateTime')?.value);
      eventStartDate.setSeconds(0);
      let eventEndDate = new Date(this.eventCreateForm.get('endDateTime')?.value);
      eventEndDate.setSeconds(0);

      this.isFormSubmitted = true;
      const formData = new FormData();
      formData.append('Id', this.eventId);
      formData.append('programId', this.selectedProgramId.toString());
      formData.append('venueId', this.eventCreateForm.get('venueId')?.value);

      const sanitizeInput = (input: string): string =>
        input.replace(/[\x00-\x1F\x7F]/g, '').trim();

      const eventName = sanitizeInput(this.eventCreateForm.get('name')?.value);
      formData.append('name', eventName);
      formData.append('startDateTime', eventStartDate.toISOString());
      formData.append('endDateTime', eventEndDate.toISOString());
      const segments = this.eventCreateForm.get('segments')?.value;
      if (this.selectedEventCoverImage) {
        formData.append('eventCoverImageFile', this.selectedEventCoverImage);
      }

      if (segments) {
        segments.forEach((segment: any, index: number) => {
          let segmentStartDate = new Date(segment.startDateTime);
          segmentStartDate.setSeconds(0);
          let segmentEndDate = new Date(segment.endDateTime);
          segmentEndDate.setSeconds(0);

          const segmentName = sanitizeInput(segment.name);

          formData.append(`segments[${index}].name`, segmentName)
          formData.append(`segments[${index}].segmentType`, segment.segmentType);
          formData.append(`segments[${index}].startDateTime`, segmentStartDate.toISOString());
          formData.append(`segments[${index}].endDateTime`, segmentEndDate.toISOString());
          formData.append(`segments[${index}].bannerImageFile`, segment.bannerImageFile);
          if (segment.segmentType === SegmentType.Sport) {
            formData.append(`segments[${index}].team1Id`, segment.team1Id.id ?? 0);
            formData.append(`segments[${index}].team2Id`, segment.team2Id.id ?? 0);
          }
          if (this.eventId > 0) {
            formData.append(`segments[${index}].id`, segment.id);
          }
        });
      }

      ///  For Insert
      if (this.eventId == 0) {
        this.eventService.createEvent(formData).subscribe({
          next: (response: any) => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Event created successfully!',
            });
            this.router.navigate(['/events']);
          },
          error: (error) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: error?.error.title || 'Failed to create event.',
            });
          },
        });
      } else {
        this.eventService.updateEventById(this.eventId, formData).subscribe({
          next: (response: any) => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Event updated successfully!',
            });
            this.router.navigate(['/events']);
          },
          error: (error) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: error?.error.title || 'Failed to update event.',
            });
          },
        });
      }
    } else {
      if (this.eventCreateForm.invalid) {
        Object.values(this.eventCreateForm.controls).forEach((control) => { });
        return;
      }
      this.eventCreateForm.markAllAsTouched();
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please fill all required fields correctly.',
      });
    }
  }

  validateEventSegmentDateRules(isBlur: boolean = false) {

    if (!this.eventCreateForm.get('startDateTime')?.value) {
      this.eventCreateForm.get('startDateTime')?.setErrors({ eventStartInvalid: 'Please select event start and end date.' });
      return;
    }

    let currentTime = new Date();
    currentTime.setSeconds(0, 0);

    let eventStart = new Date(this.eventCreateForm.get('startDateTime')?.value);
    eventStart.setSeconds(0, 0);

    // Only validate future dates for new events or when user is actively editing
    // Skip validation for existing events with past dates (allow viewing/editing past events)
    const isExistingEventWithPastDate = this.eventId > 0 && eventStart.getTime() < currentTime.getTime();

    if (!isExistingEventWithPastDate && (eventStart.getTime() - 10 * 60 * 1000) < currentTime.getTime()) {
      this.eventCreateForm.get('startDateTime')?.setErrors({ eventStartInvalid: 'The start date and time must be at least 10 minutes later than the current time.' });
      return;
    }

    this.eventCreateForm.get('startDateTime')?.setErrors(null);

    if (!this.eventCreateForm.get('endDateTime')?.value) {
      this.eventCreateForm.get('endDateTime')?.setErrors({ eventEndInvalid: 'Please select event start and end date.' });
      return;
    }

    let eventEnd = new Date(this.eventCreateForm.get('endDateTime')?.value);
    eventEnd.setSeconds(0, 0);

    if (eventStart.getTime() >= eventEnd.getTime()) {
      this.eventCreateForm.get('endDateTime')?.setErrors({ eventEndInvalid: 'End date and time must be later than the start date and time.' });
      return;
    }

    this.eventCreateForm.get('endDateTime')?.setErrors(null);

    this.minEndDate = eventStart;
    if (!isBlur) {
      this.minSegmentDate = eventStart;
      this.maxSegmentDate = eventEnd;
    }

    let segments = this.formArray;

    segments.controls.forEach((upper: AbstractControl, indexUpper: number) => {
      let upperSeg = upper as FormGroup;

      let upperSegStart = new Date(upperSeg.value.startDateTime);
      upperSegStart.setSeconds(0, 0);
      let upperSegEnd = new Date(upperSeg.value.endDateTime);
      upperSegEnd.setSeconds(0, 0);
      let startHasInvalid = false, endHasInvalid = false;

      segments.controls.forEach((lower: AbstractControl, indexLower: number) => {
        let lowerSeg = lower as FormGroup;
        let lowerSegStart = new Date(lowerSeg.value.startDateTime);
        lowerSegStart.setSeconds(0, 0);
        let lowerSegEnd = new Date(lowerSeg.value.endDateTime);
        lowerSegEnd.setSeconds(0, 0);

        if (upperSeg.value.startDateTime != null) {
          if (
            indexUpper !== indexLower &&
            lowerSeg.value.startDateTime != null &&
            lowerSeg.value.endDateTime != null &&
            upperSegStart >= lowerSegStart &&
            upperSegStart < lowerSegEnd
          ) {
            upperSeg.get('startDateTime')?.setErrors({
              segmentStartInvalid: 'The selected time overlaps with another segment. Please adjust the schedule.',
            });
            startHasInvalid = true;
          } else if (
            upperSegStart.getTime() < eventStart.getTime() ||
            upperSegStart.getTime() > eventEnd.getTime()
          ) {
            upperSeg.get('startDateTime')?.setErrors({
              segmentStartInvalid: "Start date must be within the event's start and end date time.",
            });
            startHasInvalid = true;
          }
        }

        if (upperSeg.value.endDateTime != null) {
          if (
            indexUpper !== indexLower &&
            lowerSeg.value.startDateTime != null &&
            lowerSeg.value.endDateTime != null &&
            upperSegEnd.getTime() > lowerSegStart.getTime() &&
            upperSegEnd.getTime() <= lowerSegEnd.getTime()
          ) {
            upperSeg.get('endDateTime')?.setErrors({
              segmentEndInvalid: 'The selected time overlaps with another segment. Please adjust the schedule.',
            });
            endHasInvalid = true;
          } else if (
            upperSegEnd.getTime() < eventStart.getTime() ||
            upperSegEnd.getTime() > eventEnd.getTime()
          ) {
            upperSeg.get('endDateTime')?.setErrors({
              segmentEndInvalid: "End date must be within the event's start and end date time.",
            });
            endHasInvalid = true;
          } else if (
            upperSeg.value.startDateTime != null &&
            upperSegStart.getTime() >= upperSegEnd.getTime()
          ) {
            upperSeg.get('endDateTime')?.setErrors({
              segmentEndInvalid: 'End date and time must be later than the start date and time.',
            });
            endHasInvalid = true;
          }
        }

      });

      if (!startHasInvalid) {
        upperSeg.get('startDateTime')?.setErrors(null);
        upperSeg.get('startDateTime')?.updateValueAndValidity();
      }

      if (!endHasInvalid) {
        upperSeg.get('endDateTime')?.setErrors(null);
        upperSeg.get('endDateTime')?.updateValueAndValidity();
      }
    });
  }

  triggerFileInput(input: string) {
    const fileInput = document.getElementById(input) as HTMLElement;
    fileInput.click();
  }

  getSegment(index: number) {
    return this.formArray.at(index) as FormGroup;
  }

  initCreateForm() {
    this.eventCreateForm = this.fb.group(
      {
        name: ['', [Validators.required, Validators.maxLength(53), this.noWhitespaceValidator]],
        startDateTime: [null, Validators.required],
        endDateTime: [null, Validators.required],
        venueId: [null, Validators.required],
        isPublished: [false],
        segments: this.fb.array([]),
      },
      { validators: this.dateRangeValidator }
    );
  }

  initSegment() {
    return this.fb.group({
      id: [0],
      name: ['', [Validators.required, Validators.maxLength(60), this.noWhitespaceValidator]],
      segmentType: ['', Validators.required],
      startDateTime: [null, Validators.required],
      endDateTime: [null, Validators.required],
      team1Id: [null],
      team2Id: [null],
      bannerImage: [''],
      bannerImageFile: [null],
      hasImage: [false],
      team1Logo: [''],
      team2Logo: [''],
    });
  }

  noWhitespaceValidator(control: AbstractControl): ValidationErrors | null {
    const isWhitespace = (control.value || '').trim().length === 0;
    const isValid = !isWhitespace;
    return isValid ? null : { whitespace: true };
  }

  dateRangeValidator(group: AbstractControl): { [key: string]: boolean } | null {
    const startDate = group.get('startDate')?.value;
    const endDate = group.get('endDate')?.value;

    if (startDate && endDate && endDate < startDate) {
      return { invalidDateRange: true };
    }
    return null;
  }

  get formArray() {
    return this.eventCreateForm.get('segments') as FormArray;
  }

  getVenues() {
    this.eventService.getAllVenues().subscribe((data: any) => {
      this.venues = data;
    });
  }

  getVenuesByProgram(programId: number): Observable<any> {
    return this.eventService.getVenuesByProgramId(programId).pipe(
      tap((data: any) => {
        this.venues = data;
      })
    );
  }

  getEventById(eventId: number) {
    this.eventService.getEventById(eventId).subscribe({
      next: (res: any) => {
        this.eventDetails = res;
        this.eventData.emit(res);
        const eventName = res?.name?.toLowerCase() || '';
        const nameEndsWithCopy = eventName.endsWith('copy');

        if (nameEndsWithCopy) {
          this.markEventAsDuplicate(eventId);
        }

        this.wasOriginallyDuplicate = this.isEventMarkedAsDuplicate(eventId);
        this.eventDetails?.segments.forEach(() => {
          this.addSegment();
        });
        this.updateForm();
      },
      error: (err) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.title ?? 'Failed',
        });
      },
    });
  }

  updateForm() {
    if (this.eventDetails) {
      this.eventCreateForm.patchValue({
        id: this.eventDetails.id ?? '',
        eventId: this.eventDetails.eventId ?? '',
        name: this.eventDetails.name ?? '',
        startDateTime: this.eventDetails.startDateTime ? this.convertToDateObject(this.eventDetails.startDateTime) : '',
        endDateTime: this.eventDetails.endDateTime ? this.convertToDateObject(this.eventDetails.endDateTime) : '',
        eventCoverImage: this.eventDetails.eventCoverImage ?? '',
        isPublished: this.eventDetails.isPublished ?? ''
      });

      this.getVenuesByProgram(this.eventDetails.programId).subscribe({
        next: () => {
          this.eventCreateForm.patchValue({
            venueId: this.eventDetails?.venueId ?? '',
          });
        },
        error: (err: any) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.error?.title ?? 'Failed to fetch venues',
          });
        }
      });

      this.getTeamsByProgram(this.eventDetails.programId, () => {
        this.updateSegmentForm();
      });
    }
  }

  updateSegmentForm() {
    this.eventDetails?.segments.forEach((seg: any, index: number) => {
      let segment = this.getSegment(index);
      const team1 = this.teams.find(t => t.id === seg.team1Id) || '';
      const team2 = this.teams.find(t => t.id === seg.team2Id) || '';
      segment.patchValue({
        segmentId: seg.segmentId,
        id: seg.id,
        name: seg.name,
        segmentType: seg.segmentType,
        startDateTime: this.convertToDateObject(seg.startDateTime),
        endDateTime: this.convertToDateObject(seg.endDateTime),
        team1Id: team1,
        team2Id: team2,
        team1Logo: seg.team1?.logo,
        team2Logo: seg.team2?.logo,
        bannerImage: seg.bannerImage?.trim(),
      });
    });
  }

  getTeamsByProgram(programId: number, afterTeamsLoaded?: () => void) {
    this.eventService.getTeamsByProgramId(programId).subscribe({
      next: (res: any) => {
        this.teams = res.filter((team: any) => team.isActive === true);
        if (afterTeamsLoaded) afterTeamsLoaded();
      },
      error: (err: any) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.title,
        });
      },
    });
  }

  trackByFn(index: number, item: any) {
    return item.trackingId;
  }

  isSport(segmentIndex: number): boolean {
    return this.getSegment(segmentIndex).get('segmentType')?.value === SegmentType.Sport;
  }

  isConcert(segmentIndex: number): boolean {
    return this.getSegment(segmentIndex).get('segmentType')?.value === SegmentType.Concert;
  }

  publishEvent(id: number) {
    this.confirmationService.confirm({
      message: 'Are you sure you want to publish this event?',
      header: 'Publish Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-success p-button-text',
      rejectButtonStyleClass: 'p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',
      accept: () => {
        this.eventService.publishEvent(id).subscribe({
          next: (res: any) => {
            this.isPublished = true;
            this.eventCreateForm.patchValue({ isPublished: true });
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Event published successfully.'
            });
            this.router.navigateByUrl('/', { skipLocationChange: true }).then(() => {
              this.router.navigate(['/events/event-details', id], {
                queryParams: { tab: 0 }
              }).then(success => {
              });
            });
          },
          error: (err) => {
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
          },
        });
      },
      reject: () => {
        this.messageService.add({ severity: 'info', summary: 'Cancelled', detail: 'Publish action cancelled' });
      }
    });
  }

  unPublishEvent(id: number) {
    this.confirmationService.confirm({
      message: 'Are you sure you want to unpublish this event?',
      header: 'Unpublish Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-warning p-button-text',
      rejectButtonStyleClass: 'p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',
      accept: () => {
        this.eventService.unpublishEvent(id).subscribe({
          next: (res: any) => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Event unpublished successfully'
            });
            setTimeout(() => {
              this.reloadCurrentPage();
            }, 2000);
          },
          error: (err) => {
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
          },
        });
      },
      reject: () => {
        this.messageService.add({ severity: 'info', summary: 'Cancelled', detail: 'Unpublish action cancelled' });
      }
    });
  }

  onEventImageSelected(file: File | null, index: number = -1): void {
    if (index === -1) {
      this.selectedEventCoverImage = file;
      this.eventImage = false;
      if (file && this.eventDetails) {
        this.eventDetails.eventCoverImage = '';
      }
    } else {
      const segment = this.getSegment(index);
      if (file) {
        this.selectedFiles[index] = file;
        segment.patchValue({ bannerImageFile: file, hasImage: false });
      }
      if (this.eventDetails?.segments?.[index]) {
        this.eventDetails.segments[index].bannerImage = '';
      }
    }
    if (this.eventDetails?.isPublished) {
      this.isSaveDraftEnabled = true;
    }
  }

  convertToDateObject(dateTimeString: string): Date | null {
    const date = new Date(dateTimeString);
    return isNaN(date.getTime()) ? null : date;
  }

  updateSegmentTeamValidation(event: any, index: number): void {
    const segment = this.getSegment(index);
    const team1 = segment.get('team1Id');
    const team2 = segment.get('team2Id');

    if (event.value == SegmentType.Sport) {
      team1?.setValidators([Validators.required]);
      team2?.setValidators([Validators.required]);
    } else {
      team1?.clearValidators();
      team2?.clearValidators();
    }
    team1?.updateValueAndValidity();
    team2?.updateValueAndValidity();
  }

  reloadCurrentPage(): void {
    this.router.navigateByUrl('/', { skipLocationChange: true }).then(() => {
      this.router.navigate([`/events/event-details/${this.eventId}`]);
    });
  }

  isFieldDisabled(): boolean {
    return this.eventDetails?.isPublished ?? false;
  }

  isVenueDisabled(): boolean {
    return (this.eventDetails?.isPublished ?? false) || this.wasOriginallyDuplicate;
  }

  isEndDateDisabled(): boolean {
    return false; // Allow end date to be edited even when published
  }

  onEndDateChange(event: any): void {
    this.validateEventSegmentDateRules();
    if (this.eventDetails?.isPublished) {
      this.isSaveDraftEnabled = true;
    }
  }

  // quick fix for publish event
  isEventNameCopy(): boolean {
    const eventName = this.eventCreateForm.get('name')?.value || '';
    return eventName.slice(-4).toLowerCase() === 'copy'; 
  }
  hasEventNameCopy(): boolean {
    const eventName = this.eventDetails?.name ?? '';
    return eventName.slice(-4).toLowerCase() === 'copy';
  }

  get isFormDirty(): boolean {
    const formDirty = this.eventCreateForm?.dirty ?? false;
    const hasNewEventImage = !!this.selectedEventCoverImage;
    const hasNewSegmentImages = this.selectedFiles.some(file => !!file);
    const hasRemovedEventImage = this.eventDetails?.eventCoverImage && !this.selectedEventCoverImage && this.eventDetails.eventCoverImage.trim() === '';
    const hasRemovedSegmentImages = this.eventDetails?.segments?.some((segment, index) => 
      segment.bannerImage && segment.bannerImage.trim() === '' && !this.selectedFiles[index]
    );
    
    return formDirty || hasNewEventImage || hasNewSegmentImages || hasRemovedEventImage || hasRemovedSegmentImages;
  }

  hasUnsavedChanges(): boolean {
    if (this.eventId === 0) {
      return true;
    }
    return this.isFormDirty;
  }

  onEventDateSelect(event: any, field: string): void {
    if (event) {
      const selectedDate = new Date(event);
      const currentValue = this.eventCreateForm.get(field)?.value;

      if (currentValue) {
        const oldDate = new Date(currentValue);
        const dateChanged = oldDate.getFullYear() !== selectedDate.getFullYear() ||
                           oldDate.getMonth() !== selectedDate.getMonth() ||
                           oldDate.getDate() !== selectedDate.getDate();

        if (dateChanged) {
          const currentTime = new Date();
          selectedDate.setHours(currentTime.getHours());
          selectedDate.setMinutes(currentTime.getMinutes());
          selectedDate.setSeconds(0);
          selectedDate.setMilliseconds(0);
          this.eventCreateForm.get(field)?.setValue(selectedDate);
          this.eventCreateForm.get(field)?.markAsDirty();
        }
      } else {
        const currentTime = new Date();
        selectedDate.setHours(currentTime.getHours());
        selectedDate.setMinutes(currentTime.getMinutes());
        selectedDate.setSeconds(0);
        selectedDate.setMilliseconds(0);
        this.eventCreateForm.get(field)?.setValue(selectedDate);
        this.eventCreateForm.get(field)?.markAsDirty();
      }
      this.validateEventSegmentDateRules();
    }
  }

  onSegmentDateSelect(event: any, segmentIndex: number, field: string): void {
    if (event) {
      const selectedDate = new Date(event);
      const segment = this.getSegment(segmentIndex);
      const currentValue = segment.get(field)?.value;

      if (currentValue) {
        const oldDate = new Date(currentValue);
        const dateChanged = oldDate.getFullYear() !== selectedDate.getFullYear() ||
                           oldDate.getMonth() !== selectedDate.getMonth() ||
                           oldDate.getDate() !== selectedDate.getDate();

        if (dateChanged) {
          const currentTime = new Date();
          selectedDate.setHours(currentTime.getHours());
          selectedDate.setMinutes(currentTime.getMinutes());
          selectedDate.setSeconds(0);
          selectedDate.setMilliseconds(0);
          segment.get(field)?.setValue(selectedDate);
          segment.get(field)?.markAsDirty();
        }
      } else {
        const currentTime = new Date();
        selectedDate.setHours(currentTime.getHours());
        selectedDate.setMinutes(currentTime.getMinutes());
        selectedDate.setSeconds(0);
        selectedDate.setMilliseconds(0);
        segment.get(field)?.setValue(selectedDate);
        segment.get(field)?.markAsDirty();
      }
      this.validateEventSegmentDateRules();
      if (this.eventDetails?.isPublished) {
        this.isSaveDraftEnabled = true;
      }
    }
  }

  private markEventAsDuplicate(eventId: number): void {
    try {
      const storageKey = 'duplicatedEvents';
      const now = new Date().getTime();
      const expiryTime = now + (24 * 60 * 60 * 1000);

      let duplicatedEvents = this.getDuplicatedEventsFromStorage();
      duplicatedEvents[eventId] = expiryTime;

      localStorage.setItem(storageKey, JSON.stringify(duplicatedEvents));
    } catch (error) {

    }
  }

  private isEventMarkedAsDuplicate(eventId: number): boolean {
    try {
      const duplicatedEvents = this.getDuplicatedEventsFromStorage();
      const expiryTime = duplicatedEvents[eventId];

      if (!expiryTime) {
        return false;
      }
      const now = new Date().getTime();
      if (now > expiryTime) {
        this.removeExpiredDuplicateMark(eventId);
        return false;
      }
      return true;
    } catch (error) {
      return false;
    }
  }

  private getDuplicatedEventsFromStorage(): { [eventId: number]: number } {
    try {
      const storageKey = 'duplicatedEvents';
      const stored = localStorage.getItem(storageKey);
      return stored ? JSON.parse(stored) : {};
    } catch (error) {
      return {};
    }
  }

  private removeExpiredDuplicateMark(eventId: number): void {
    try {
      const storageKey = 'duplicatedEvents';
      let duplicatedEvents = this.getDuplicatedEventsFromStorage();
      delete duplicatedEvents[eventId];
      localStorage.setItem(storageKey, JSON.stringify(duplicatedEvents));
    } catch (error) {
    }
  }

  private cleanExpiredDuplicateMarks(): void {
    try {
      const now = new Date().getTime();
      const duplicatedEvents = this.getDuplicatedEventsFromStorage();
      const storageKey = 'duplicatedEvents';

      const cleanedEvents: { [eventId: number]: number } = {};
      for (const [eventId, expiryTime] of Object.entries(duplicatedEvents)) {
        if (now <= expiryTime) {
          cleanedEvents[Number(eventId)] = expiryTime;
        }
      }

      localStorage.setItem(storageKey, JSON.stringify(cleanedEvents));
    } catch (error) {
    }
  }

  // Note: Min/max date constraints are not applied to calendars to avoid issues with duplicated events
  // Validation is handled by validateEventSegmentDateRules() which provides error messages
  // Keeping these methods commented for reference in case constraints are needed in the future

  // getEventMinDate(): Date {
  //   if (this.eventId > 0 && this.eventDetails) {
  //     return new Date(1900, 0, 1);
  //   }
  //   return this.minDate;
  // }

  // getEventEndMinDate(): Date {
  //   if (this.eventId > 0 && this.eventDetails) {
  //     return new Date(1900, 0, 1);
  //   }
  //   return this.minEndDate;
  // }

  // getSegmentMinDate(): Date {
  //   if (this.eventId > 0 && this.eventDetails) {
  //     return new Date(1900, 0, 1);
  //   }
  //   const eventStartDate = this.eventCreateForm?.get('startDateTime')?.value;
  //   if (eventStartDate) {
  //     return new Date(eventStartDate);
  //   }
  //   return new Date(1900, 0, 1);
  // }

  // getSegmentMaxDate(): Date {
  //   if (this.eventId > 0 && this.eventDetails) {
  //     return new Date(2100, 11, 31);
  //   }
  //   const eventEndDate = this.eventCreateForm?.get('endDateTime')?.value;
  //   if (eventEndDate) {
  //     return new Date(eventEndDate);
  //   }
  //   return new Date(2100, 11, 31);
  // }
}
