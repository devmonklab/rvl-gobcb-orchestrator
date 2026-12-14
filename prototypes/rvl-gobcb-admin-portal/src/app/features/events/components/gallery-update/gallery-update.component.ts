import { ChangeDetectorRef, Component, Input, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { MessageService, TreeNode } from 'primeng/api';
import { EventService } from '../../services/event.service';
import { Router } from '@angular/router';
import { ActionType, ReservationActionType } from '../../models/event.model';
import { ProgramService } from '../../../../core/services/program.service';

@Component({
  selector: 'app-gallery-update',
  standalone: false,
  templateUrl: './gallery-update.component.html',
  styleUrl: './gallery-update.component.scss'
})
export class GalleryUpdateComponent {
  private readonly destroyRef = inject(DestroyRef);
  @Input() eventId: number = 0;
  files!: TreeNode[];
  selectedProgramId: number = 0;
  deAllocateForm: FormGroup | any;
  allocateForm: FormGroup | any;
  reservationForm: FormGroup | any;
  releaseForm: FormGroup | any;
  allocateList: any;
  allocateDeallocateList: any;
  reservationList: any;
  reservationReleaseList: any;
  isAllocateFormVisible: boolean = false;
  isDeallocateFormVisible: boolean = false;
  isReservationFormVisible: boolean = false;
  isReleaseFormVisible: boolean = false;
  seatUnitPrice: number = 0;
  deallocate: string = ActionType.Deallocate;
  released: string = ReservationActionType.Released;
  hierarchyData: any = { seatsArray: '' };
  seatReservationhierarchyData: any;
  numberOfAvailableSeats: number = 0;
  numberOfSeatsArray: number[] = [];
  numberOfReleasedSeatsArray: number[] = [];
  totalRelesedSeats: number[] = [];
  releaseReservationList: any;
  selectedRowData: any;
  isSeatDialogVisible: boolean = false;
  isReservedSeatDialogVisible: boolean = false;
  //showTicketType: boolean = false;
  seatStringExists: boolean = false;
  invalidSeatsError: boolean = false;
  invalidSeatsErrorForDeallocation: boolean = false;
  invalidReservationSeatsError: boolean = false;
  existingSeats: string[] = [];
  seatsValueForAllocation: string = '';
  deallocationSeats: string = '';
  availableSeatsForReserve: string[] = [];
  releaseHierarchyData: any = { releaseSeatsArray: [] };
  invalidReleaseSeatsError: boolean = false;
  releaseSeats: string = '';
  allocateOnlyList: any[] = [];
  reserveOnlyList: any[] = [];
  reserveOnlyWithReservationAndTicketTypeList: any[] = [];
  selectedReservationCategory: string | null = null;
  selectedTicketType: string | null = null;
  isReservedSeatDialogVisibleForReleaseForm = false;
  actionList = [
    { label: 'Allocate', value: ActionType.Allocate },
    { label: 'Deallocate', value: ActionType.Deallocate },
  ];
  reservationActionList = [
    { label: 'Released', value: ReservationActionType.Released },
    { label: 'Reserved', value: ReservationActionType.Reserved },
  ];
  ticketTypes = [
    { label: 'Complimentary', value: 'Complimentary' },
    { label: 'Partner Sale', value: 'Partner' }

  ];
  reservationCategories = [
    { label: 'Digital Print', value: 'DigitalPrint' },
    { label: 'Printing', value: 'Printing' },
    { label: 'Reserved Only', value: 'ReservedOnly' }
  ];

  releaseTypesFull = [
    { label: 'Digital Print', value: 'DigitalPrint' },
    { label: 'Printing', value: 'Printing' },
    { label: 'Reserved Only', value: 'ReservedOnly' },
    { label: 'To Online', value: 'ToOnline' },
  ];

  releaseTypes = [...this.releaseTypesFull];

  seatsViewInfo = {
    ticketType: '',
    reservationType: '',
    totalReservedCount: 0
  };

  seatsViewInfoForReserve = {
    ticketType: '',
    reservationType: '',
    totalReservedCount: 0
  };

  constructor(
    private readonly eventService: EventService,
    private readonly messageService: MessageService,
    private readonly router: Router,
    private readonly cdr: ChangeDetectorRef,
    private readonly programService: ProgramService
  ) {
    this.files = [];
  }

  ngOnInit() {
    this.programService.programId$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((id: number) => {
      this.selectedProgramId = id;
    });
    this.deAllocateForm = new FormGroup({
      caId: new FormControl(null, [Validators.required]),
      ticketingCapacity: new FormControl(null, [Validators.required, Validators.min(1)]),
      seats: new FormControl('')
    });

    this.allocateForm = new FormGroup({
      ticketingCapacity: new FormControl(null, [Validators.required, Validators.min(1)]),
      seats: new FormControl(''),
    });

    this.allocateForm.get('seats').valueChanges.subscribe(() => {
      this.updateAllocationCapacity();
    });

    this.reservationForm = new FormGroup({
      numberOfSeats: new FormControl(null, [Validators.required, Validators.min(1)]),
      isPercentage: new FormControl(false),
      percentageValue: new FormControl(null, [Validators.min(0), Validators.max(100)]),
      reservationCategory: new FormControl(null, [Validators.required]),
      ticketType: new FormControl(null),
      seats: new FormControl('')
    });
    this.reservationForm.get('reservationCategory')!.valueChanges.subscribe((value: string) => {
      const ticketTypeControl = this.reservationForm.get('ticketType');

      if (value === 'ReservedOnly') {
        ticketTypeControl!.clearValidators();
      } else {
        ticketTypeControl!.setValidators([Validators.required]);
      }

      ticketTypeControl!.updateValueAndValidity();
    });

    this.releaseForm = new FormGroup({
      reservationId: new FormControl(null, [Validators.required]),
      numberOfSeats: new FormControl(null, [Validators.required, Validators.min(1)]),
      isPercentage: new FormControl(false),
      percentageValue: new FormControl(null, [Validators.min(0), Validators.max(100)]),
      ticketType: new FormControl(null),
      ticketTypeRelease: new FormControl(null),
      reservationCategory: new FormControl(null, [Validators.required]),
      releaseType: new FormControl(null, [Validators.required]),
      seats: new FormControl(''),
    });
    this.releaseForm.get('releaseType')!.valueChanges.subscribe((value: string) => {
      const ticketType = this.releaseForm.get('ticketTypeRelease');

      if (value === 'ReservedOnly' || value === 'ToOnline') {
        ticketType!.clearValidators();
      } else {
        ticketType!.setValidators([Validators.required]);
      }

      ticketType!.updateValueAndValidity();
    });

    this.getGalleryData(this.eventId);
    this.reservationForm.get('percentageValue').valueChanges.subscribe((percentageValue: number) => {
      if (this.reservationForm.get('isPercentage').value) {
        const availableCapacity = this.hierarchyData?.availableCapacity || 0;
        const numberOfSeats = Math.round((percentageValue / 100) * availableCapacity);
        this.reservationForm.patchValue({ numberOfSeats });
      }
    });
    this.reservationForm.get('isPercentage').valueChanges.subscribe((isPercentage: boolean) => {
      this.reservationForm.patchValue({ numberOfSeats: 0 });
      this.reservationForm.patchValue({ percentageValue: 0 });
    });

    this.releaseForm.get('percentageValue').valueChanges.subscribe((percentageValue: number) => {
      if (this.releaseForm.get('isPercentage').value) {
        //const availableCapacity = this.releaseHierarchyData?.availableCapacity || 0;
        const reservationId = this.releaseForm.get('reservationId').value;
        const availableCapacity = this.reservationReleaseList
          .find((m: { id: number; remainingReservedSeat: number }) => m.id === reservationId)
          ?.remainingReservedSeat;

        const numberOfSeats = Math.round((percentageValue / 100) * availableCapacity);
        this.releaseForm.patchValue({ numberOfSeats: isNaN(numberOfSeats) ? 0 : numberOfSeats });
      }
    });
    this.releaseForm.get('isPercentage').valueChanges.subscribe((isPercentage: boolean) => {
      this.releaseForm.patchValue({ numberOfSeats: 0 });
      this.releaseForm.patchValue({ percentageValue: 0 });
    });
  }

  validateAllocationSeats() {
    const seatPattern = /^[A-Z]+[0-9]+$/;
    const original = this.seatsValueForAllocation || '';
    const seatsArray = original.split(',').map(s => s.trim()).filter(s => s !== '');
    const hasEmpty = original.startsWith(',') || original.endsWith(',') || original.includes(',,');
    if (original.length > 0) {
      this.invalidSeatsError =
        hasEmpty ||
        seatsArray.length === 0 ||
        seatsArray.some(seat => !seatPattern.test(seat));
    } else {
      this.invalidSeatsError = false;
    }
    const seatSources = [
      this.hierarchyData?.seats,
      this.hierarchyData?.allocatedSeats
    ];
    const allExistingSeats = seatSources
      .filter(Boolean)
      .flatMap((seatStr: string) => seatStr.split(',').map((s: string) => s.trim()).filter((s: string) => s));

    this.seatStringExists = seatsArray?.some(seat => allExistingSeats.includes(seat));
  }

  onPasteSeats(event: ClipboardEvent) {
    setTimeout(() => {
      // Update the form control value with the pasted content
      const textarea = event.target as HTMLTextAreaElement;
      const pastedValue = textarea.value;

      // Update the model and form control
      this.seatsValueForAllocation = pastedValue;
      this.allocateForm.get('seats')?.setValue(pastedValue);
      this.allocateForm.get('seats')?.markAsDirty();
      this.allocateForm.get('seats')?.markAsTouched();

      // Run validation
      this.validateAllocationSeats();
      this.updateAllocationCapacity();

      // Trigger change detection
      this.cdr.detectChanges();
    }, 0);
  }

  updateAllocationCapacity() {
    this.validateAllocationSeats();
    const seatsArray = this.seatsValueForAllocation?.split(',').map(s => s.trim()).filter(s => s !== '');
    this.allocateForm.get('ticketingCapacity').setValue(seatsArray?.length);
  }

  showSeatDialog(rowData: any) {
    this.selectedRowData = { ...rowData };
    this.isSeatDialogVisible = true;
    const seatSources = [
      rowData.seats,
      rowData.allocatedSeats
    ];

    const allSeats = seatSources
      .filter(Boolean)
      .flatMap((seatStr: string) => seatStr.split(',').map((s: string) => s.trim()).filter((s: string) => s));

    // Get released seats array
    const releasedSeatsArray = rowData.releasedSeats ? rowData.releasedSeats.split(',').map((s: string) => s.trim()).filter((s: string) => s) : [];

    // Filter out released seats from other arrays
    const pendingSeatsArray = rowData.pendingSeats ? rowData.pendingSeats.split(',').map((s: string) => s.trim()).filter((s: string) => s) : [];
    const purchasedSeatsArray = rowData.purchasedSeats ? rowData.purchasedSeats.split(',').map((s: string) => s.trim()).filter((s: string) => s) : [];
    const reservedSeatsArray = rowData.reservedSeats ? rowData.reservedSeats.split(',').map((s: string) => s.trim()).filter((s: string) => s) : [];

    this.selectedRowData.seatsArray = Array.from(new Set(allSeats));
    this.selectedRowData.pendingSeatsArray = pendingSeatsArray.filter((seat: string) => !releasedSeatsArray.includes(seat));
    this.selectedRowData.purchasedSeatsArray = purchasedSeatsArray.filter((seat: string) => !releasedSeatsArray.includes(seat));
    this.selectedRowData.reservedSeatsArray = reservedSeatsArray.filter((seat: string) => !releasedSeatsArray.includes(seat));
  }

  showReservedSeatDialog(detailInfo: any, parentRowData: any) {
    this.selectedRowData = {
      ...detailInfo,
      galleryName: parentRowData.galleryName,
      blockName: parentRowData.blockName,
      levelName: parentRowData.levelName
    };
    this.seatsViewInfoForReserve.ticketType = this.getTicketTypeLabel(detailInfo?.type);
    this.seatsViewInfoForReserve.reservationType = this.getReservationCategoryLabel(detailInfo?.reservationCategory, detailInfo?.releaseCategory);
    this.seatsViewInfoForReserve.totalReservedCount = detailInfo?.numberOfSeats || 0;
    this.isReservedSeatDialogVisible = true;
    const seatSources = [
      detailInfo.seats,
      detailInfo.allocatedSeats
    ];

    const allSeats = seatSources
      .filter(Boolean)
      .flatMap((seatStr: string) => seatStr.split(',').map((s: string) => s.trim()).filter((s: string) => s));

    this.selectedRowData.seatsArray = Array.from(new Set(allSeats));
    const reservedSeatsArray = detailInfo.seats ? detailInfo.seats.split(',').map((s: string) => s.trim()).filter((s: string) => s) : [];
    this.selectedRowData.reservedSeatsArray = reservedSeatsArray;
  }

  showTicketType(): boolean {
    const selected = this.reservationForm.get('reservationCategory')?.value;
    return selected === 'DigitalPrint' || selected === 'Printing';
  }

  validateDeallocateSeats() {
    const seatPattern = /^[A-Z]+[0-9]+$/;
    const original = this.deallocationSeats || '';
    const seatsArray = original.split(',').map(seat => seat.trim()).filter(seat => seat !== '');
    const hasEmpty = original.startsWith(',') || original.endsWith(',') || original.includes(',,');
    const existingSeatsSet = new Set(this.hierarchyData.seatsArray || []);

    if (original.length > 0) {
      this.invalidSeatsErrorForDeallocation =
        hasEmpty ||
        seatsArray.length === 0 ||
        seatsArray.some(seat => !seatPattern.test(seat) || !existingSeatsSet.has(seat));
    } else {
      this.invalidSeatsErrorForDeallocation = false;
    }

    if (!this.invalidSeatsErrorForDeallocation) {
      this.deAllocateForm.patchValue({
        ticketingCapacity: seatsArray.length
      });
    }
  }

  validateReleaseSeats() {
    const enteredReleaseSeatsArray = (this.releaseSeats || '').split(',').map(seat => seat.trim()).filter(seat => seat !== '');
    const existingReleaseSeatsSet = new Set(this.releaseHierarchyData.releaseSeatsArray);

    this.invalidReleaseSeatsError = enteredReleaseSeatsArray.some(seat => !existingReleaseSeatsSet.has(seat));

    if (!this.invalidReleaseSeatsError) {
      this.releaseForm.patchValue({
        numberOfSeats: enteredReleaseSeatsArray.length
      });
    }
  }

  validateReservationSeats() {
    const seatPattern = /^[A-Z]+[0-9]+$/;
    const enteredSeatsArray = this.reservationForm.get('seats').value.split(',').map((seat: string) => seat.trim());
    const availableSeatsSet = new Set(this.availableSeatsForReserve);

    this.invalidReservationSeatsError = enteredSeatsArray.some((seat: string) => !seatPattern.test(seat) || !availableSeatsSet.has(seat));

    if (!this.invalidReservationSeatsError) {
      this.reservationForm.patchValue({
        numberOfSeats: enteredSeatsArray.length
      });
    }

    const reservationCategory = this.reservationForm.get('reservationCategory')?.value;
    const ticketTypeControl = this.reservationForm.get('ticketType');

    if (reservationCategory === 'DigitalPrint' || reservationCategory === 'Printing') {
      ticketTypeControl?.setValidators([Validators.required]);
    } else {
      ticketTypeControl?.clearValidators();
      ticketTypeControl?.setValue(null);
    }
    ticketTypeControl?.updateValueAndValidity();
  }

  getGalleryData(eventId: number) {
    this.eventService.getGalleryData(eventId).subscribe({
      next: (res: any) => {
        this.files = res.body;
        this.sortBlocks(this.files);
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
      },
    });
  }

  sortBlocks(nodes: any[]): void {
    nodes.forEach(node => {
      if (node.children) {
        node.children.sort((a: any, b: any) => a.data.blockName.localeCompare(b.data.blockName));
        this.sortBlocks(node.children);
      }
    });
  }

  getAllocate(eventId: number, levelId: number, action: any) {
    this.eventService.getCapacityAdjustmentByEventLevel(eventId, levelId, action, this.selectedProgramId).subscribe({
      next: (res: any) => {
        if (action === null) {
          this.allocateList = res.filter((item: any) => {
            if (item.action !== "Allocate") return false;
            if (item.availableSeats) {
              return item.availableSeats.length > 0;
            }
            return item.ticketingCapacity > 0;
          });
        } else {
          this.allocateList = res;
        }
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
      },
    });
  }

  getAllocateDeallocate(eventId: number, levelId: number, action: any) {
    this.eventService.getCapacityAdjustmentByEventLevel(eventId, levelId, action, this.selectedProgramId).subscribe({
      next: (res: any) => {
        this.allocateDeallocateList = res;
        this.allocateOnlyList = res.filter((item: any) => item.action === "Allocate");
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
      },
    });
  }

  openAllocateListView(rowData: any, action: any = null) {
    rowData.isAllocateViewing = true;
    this.getAllocate(this.eventId, rowData.levelId, action);
  }

  openDeallocateListView(rowData: any, action: any = null) {
    rowData.isDeAllocateViewing = true;
    this.getAllocateDeallocate(this.eventId, rowData.levelId, null);
  }

  openAllocateForm(rowData: any) {
    this.hierarchyData = rowData;
    this.isAllocateFormVisible = true;

    const seatSources = [
      rowData.seats,
      rowData.allocatedSeats
    ];

    const allSeats = seatSources
      .filter(Boolean)
      .flatMap((seatStr: string) => seatStr.split(',').map((s: string) => s.trim()).filter((s: string) => s));

    this.hierarchyData.seatsArray = Array.from(new Set(allSeats));
  }

  openDeallocateForm(rowData: any) {
    this.hierarchyData = rowData;
    this.isDeallocateFormVisible = true;
    this.hierarchyData.seatsArray = rowData.seats ? rowData.seats.split(',').map((seat: any) => seat.trim()) : '';
    this.getAllocate(this.eventId, rowData.levelId, null);
  }

  createAllocate() {
    const paylod = {
      eventId: this.eventId,
      galleryId: this.hierarchyData.galleryId,
      blockId: this.hierarchyData.blockId,
      levelId: this.hierarchyData.levelId,
      ticketingCapacity: this.allocateForm.value.ticketingCapacity,
      seats: this.allocateForm.value.seats || '',
      hasSeats: this.hierarchyData.hasSeats,
      action: ActionType.Allocate,
      programId: this.selectedProgramId
    };

    this.eventService.createCapacityAdjustment(paylod).subscribe({
      next: (res: any) => {
        this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Successfully Allocated.' });
        this.getGalleryData(this.eventId);
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
      },
    });
    this.allocateFormClear();
  }

  createDeallocate() {
    const enteredSeatsArray = this.deallocationSeats.split(',').map(seat => seat.trim());
    const seatsString = enteredSeatsArray.join(',');
    const paylod = {
      eventId: this.eventId,
      galleryId: this.hierarchyData.galleryId,
      blockId: this.hierarchyData.blockId,
      levelId: this.hierarchyData.levelId,
      ticketingCapacity: this.deAllocateForm.value.ticketingCapacity,
      seats: seatsString,
      hasSeats: this.hierarchyData.hasSeats,
      action: ActionType.Deallocate,
      caId: this.deAllocateForm.value.caId,
      programId: this.selectedProgramId
    };

    this.eventService.createCapacityAdjustment(paylod).subscribe({
      next: (res: any) => {
        this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Successfully Deallocated.' });
        this.getGalleryData(this.eventId);
        this.getAllocate(this.eventId, this.hierarchyData.levelId, null);
        this.cdr.detectChanges();
      },
      error: (err) => {
        let errorMessage = err?.error?.title;
        if (err?.error?.title === 'cannot_deallocate_more_than_allocate') {
          errorMessage = 'You cannot decrease the seat capacity beyond the allocated limit.';
        }
        this.messageService.add({ severity: 'error', summary: 'Error', detail: errorMessage });
      },
    });
    this.deAllocateFormClear();
  }

  getReservation(levelId: number, action: any = null) {
    const payload = {
      eventId: this.eventId,
      levelId: levelId,
      actionType: action,
    };
    this.eventService.getSeatReservationByEventLevel(payload, this.selectedProgramId).subscribe({
      next: (res: any) => {
        this.reservationList = res.sort((a: any, b: any) => a.id - b.id);;
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
      },
    });
  }

  getReservationRelease(levelId: number, action: any = null) {
    const payload = {
      eventId: this.eventId,
      levelId: levelId,
      actionType: action,
    };
    this.eventService.getSeatReservationByEventLevel(payload, this.selectedProgramId).subscribe({
      next: (res: any) => {
        this.reservationReleaseList = res;
        this.releaseReservationList = res.sort((a: any, b: any) => a.id - b.id);
        this.reserveOnlyList = res.filter((item: any) => item.action === 'Reserved');
        this.reserveOnlyWithReservationAndTicketTypeList = res.filter((item: any) => item.action === 'Reserved');
        let i = 1;
        this.numberOfReleasedSeatsArray = [];
        this.numberOfReleasedSeatsArray[0] = 0;
        this.totalRelesedSeats[0] = 0;

        for (let item of this.releaseReservationList) {
          if (item.action === "Reserved") {
            if (item?.reservationId == undefined) {
              this.numberOfReleasedSeatsArray[i] = -item.numberOfSeats;
            }
            else {
              this.numberOfReleasedSeatsArray[i] = 0;
            }
            this.totalRelesedSeats[i] = 0;
            i++;
          } else {
            this.numberOfReleasedSeatsArray[i - 1] += item.numberOfSeats;
            this.totalRelesedSeats[i - 1] += item.numberOfSeats;
          }
        }
        for (var j = 1; j < this.numberOfReleasedSeatsArray.length; j++) {
          this.numberOfReleasedSeatsArray[j] += this.numberOfReleasedSeatsArray[j - 1];
        }
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
      },
    });
  }

  openReservationListView(rowData: any) {
    rowData.isReservedViewing = true;
    this.seatReservationhierarchyData = rowData;
    this.getReservation(rowData.levelId, ReservationActionType.Reserved);
    this.getReservationRelease(rowData.levelId, null);
  }

  openReleaseListView(rowData: any) {
    rowData.isReleasedViewing = true;
    this.seatReservationhierarchyData = rowData;
    this.getReservationRelease(rowData.levelId, null);
  }

  updatePriceByLevel(rowData: any) {
    rowData.isUnitPriceEditing = false;
    rowData.unitPrice = this.seatUnitPrice;

    this.eventService.updatePriceByLevel(this.eventId, rowData.levelId, this.seatUnitPrice).subscribe({
      next: (res: any) => {
        if (res) {
          this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Level price updated' });
        } else {
          this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed price update' });
        }
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
      },
    });
  }

  openReservationForm(rowData: any) {
    this.selectedRowData = rowData;
    this.hierarchyData = rowData;
    this.isReservationFormVisible = true;
    this.updateReserveMax();
    this.availableSeatsForReserve = rowData.availableForReserveSeats ? rowData.availableForReserveSeats.split(',').map((seat: any) => seat.trim()) : ''
  }

  openReleaseForm(rowData: any) {
    this.releaseHierarchyData = rowData;
    this.isReleaseFormVisible = true;
    // this.releaseHierarchyData.releaseSeatsArray = rowData.seats ? rowData.seats.split(',').map((seat: any) => seat.trim()) : '';
    // this.getReservation(rowData.levelId, ReservationActionType.Reserved);
    this.releaseForm.reset({
      reservationId: null,
      numberOfSeats: null,
      seats: ''
    });
    this.releaseHierarchyData.releaseSeatsArray = [];
    this.getReservationRelease(rowData.levelId, null);
  }

  createReservation() {
    const seatsString = this.reservationForm.get('seats').value || '';
    const reserveType = this.reservationForm.value.reservationCategory;
    if (reserveType === 'ReservedOnly') {
      this.reservationForm.patchValue({ ticketType: null });
    }
    const payload = {
      eventId: this.eventId,
      galleryId: this.seatReservationhierarchyData.galleryId,
      blockId: this.seatReservationhierarchyData.blockId,
      levelId: this.seatReservationhierarchyData.levelId,
      numberOfSeats: this.reservationForm.value.numberOfSeats,
      type: this.reservationForm.value.ticketType,
      reservationCategory: reserveType,
      hasSeats: this.seatReservationhierarchyData.hasSeats,
      seats: seatsString,
      action: ReservationActionType.Reserved,
      RemainingReservedSeat: this.reservationForm.value.numberOfSeats,
      programId: this.selectedProgramId
    };

    this.eventService.createSeatReservation(payload).subscribe({
      next: (res: any) => {
        this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Successfully Reserved' });
        this.getGalleryData(this.eventId);
        this.cdr.detectChanges();
      },
      error: (err) => {
        if (err?.error?.title == 'no_seats_available') {
          this.messageService.add({ severity: 'error', summary: 'Error', detail: 'No seats available. All seats have already been reserved.' });
        }
        else {
          this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
        }
      },
    });
    this.reserveFormClear();
  }

  createRelease() {
    const seatsString = this.releaseForm.value.seats || '';
    const releaseType = this.releaseForm.value.releaseType;
    if (releaseType === 'ToOnline' || releaseType === 'ReservedOnly') {
      this.releaseForm.patchValue({ ticketTypeRelease: null });
    }
    const payload = {
      eventId: this.eventId,
      galleryId: this.seatReservationhierarchyData.galleryId,
      blockId: this.seatReservationhierarchyData.blockId,
      levelId: this.seatReservationhierarchyData.levelId,
      numberOfSeats: this.releaseForm.value.numberOfSeats,
      type: this.releaseForm.value.ticketTypeRelease,
      reservationCategory: releaseType === 'ToOnline' ? null : releaseType,
      seats: seatsString,
      hasSeats: this.seatReservationhierarchyData.hasSeats,
      action: releaseType === 'ToOnline' ? ReservationActionType.Released : ReservationActionType.Reserved,
      reservationId: this.releaseForm.value.reservationId,
      reservationNumber: this.reserveOnlyList.find(f => f.id == this.releaseForm.value.reservationId)?.reservationNumber ?? null,
      RemainingReservedSeat: this.releaseForm.value.numberOfSeats,
      ReleaseCategory: releaseType === 'ToOnline' ? releaseType : null,
      programId: this.selectedProgramId
    };

    //reservationCategory: this.releaseForm.value.reservationCategory,
    this.eventService.createSeatReservation(payload).subscribe({
      next: (res: any) => {
        this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Successfully Released' });
        this.getGalleryData(this.eventId);
        this.cdr.detectChanges();
      },
      error: (err) => {
        if (err?.error?.title == 'reservation_ticket_already_requested_or_generated') {
          this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Tickets already requested or generated cannot be released at this moment.' });
        }
        else if (err?.error?.title == 'cannot_released_more_than_reserved') {
          this.messageService.add({ severity: 'error', summary: 'Error', detail: 'No reserved seats available for release.' });
        }
        else {
          this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
        }
      },
    });
    this.releaseFormClear();
  }

  toggleUpdateMode(rowData: any) {
    rowData.isUnitPriceEditing = true;
  }

  reloadCurrentPage(): void {
    this.router.navigateByUrl('/', { skipLocationChange: true }).then(() => {
      this.router.navigate([`/events/event-details/${this.eventId}`]);
    });
  }

  cancelUnitPrice(rowData: any) {
    rowData.isUnitPriceEditing = false;
  }

  updateDeallocateMax(caId: string) {
    const selectedAllocation = this.allocateOnlyList.find((item: any) => item.id === caId);
    if (selectedAllocation) {
      this.hierarchyData.seatsArray = selectedAllocation.availableSeats ? selectedAllocation.availableSeats.split(',').map((seat: any) => seat.trim()) : [];
      const maxAllocateSeat = selectedAllocation.ticketingCapacity;
      this.deAllocateForm.get('ticketingCapacity').setValidators([Validators.required, Validators.max(maxAllocateSeat), Validators.min(1)]);
      this.deAllocateForm.get('ticketingCapacity').updateValueAndValidity();
    } else {
      this.hierarchyData.seatsArray = [];
    }
    this.validateDeallocateSeats();
  }

  updateReleaseMax(reservationId: number) {
    const selectedReservation = this.reserveOnlyList.find((x: { id: any }) => x.id === reservationId);
    // const selectedReservation = this.reservationList.find((x: { id: any }) => x.id === reservationId);
    if (selectedReservation) {
      // this.releaseHierarchyData.releaseSeatsArray = selectedReservation.seats.split(',').map((seat: any) => seat.trim());
      this.releaseHierarchyData.releaseSeatsArray = selectedReservation.availableSeats
        ? selectedReservation.availableSeats.split(',').map((seat: any) => seat.trim()) : [];

      this.releaseHierarchyData.remainingReservedSeat = selectedReservation.remainingReservedSeat || 0;

      const maxReleaseSeats = selectedReservation.numberOfSeats;
      this.releaseForm.get('numberOfSeats').setValidators([Validators.required, Validators.max(maxReleaseSeats), Validators.min(1)]);
      this.releaseForm.get('numberOfSeats').updateValueAndValidity();
    } else {
      this.releaseHierarchyData.releaseSeatsArray = [];
    }
    this.validateReleaseSeats();
  }

  updateReserveMax() {
    this.reservationForm.get('numberOfSeats').setValidators([Validators.required, Validators.max(this.hierarchyData.availableCapacity), Validators.min(1)]);
    this.reservationForm.get('numberOfSeats').updateValueAndValidity();
  }

  allocateFormClear() {
    this.allocateForm.reset({
      ticketingCapacity: null
    });
  }

  deAllocateFormClear() {
    this.deAllocateForm.reset({
      caId: null,
      ticketingCapacity: null
    });
  }

  reserveFormClear() {
    this.reservationForm.reset({
      numberOfSeats: null
    });
  }

  releaseFormClear() {
    this.releaseForm.reset({
      reservationId: null,
      numberOfSeats: null
    });
  }
  getReservationCategoryLabel(value: string, value1: string): string {
    const match = this.reservationCategories.find(c => c.value === value);
    if (match) {
      return match.label;
    }
    const match1 = this.releaseTypesFull.find(c => c.value === value1);
    return match1 ? match1.label : '-';
  }
  getTicketTypeLabel(value: string): string {
    const match = this.ticketTypes.find(c => c.value === value);
    return match ? match.label : '-';
  }
  getReleaseTypeLabel(value: string): string {
    const match = this.releaseTypesFull.find(c => c.value === value);
    return match ? match.label : value;
  }
  getRemainingReservedSeats(detailInfo: any, rowdata: any): number {

    let remainingReserved = detailInfo.numberOfSeats;
    // if(detailInfo.action === ReservationActionType.Reserved) {
    //   remainingReserved = '-';
    // }
    return remainingReserved;
  }


  openViewSeatsDialogForRelease(rowData: any, detailInfo: any) {
    // console.log('Reserved Row Data:', rowData);
    this.selectedRowData = { ...rowData };
    this.seatsViewInfo.ticketType = this.getTicketTypeLabel(detailInfo?.type);
    this.seatsViewInfo.reservationType = this.getReservationCategoryLabel(detailInfo?.reservationCategory, detailInfo?.releaseCategory);
    this.seatsViewInfo.totalReservedCount = detailInfo?.numberOfSeats || 0;

    const selectedReservation = this.reserveOnlyList.find((x: { id: any }) => x.id === detailInfo?.id);
    if (selectedReservation) {
      this.releaseHierarchyData.releaseSeatsArray = selectedReservation.availableSeats
        ? selectedReservation.availableSeats.split(',').map((seat: any) => seat.trim()) : [];

    } else {
      this.releaseHierarchyData.releaseSeatsArray = [];
    }
    // this.validateReleaseSeats();

    this.isReservedSeatDialogVisibleForReleaseForm = true;
  }
  onReservationCategoryChange(category: string) {
    this.releaseTypes = this.releaseTypesFull.filter(
      type => type.value !== category
    );

    // Optional: clear Release Type selection if it was filtered out
    if (this.releaseForm.get('releaseType')?.value === category) {
      this.releaseForm.get('releaseType')?.setValue(null);
    }

    this.selectedReservationCategory = category;
    if (category === 'ReservedOnly') {
      this.selectedTicketType = null; // Reset ticket type if category is ReservedOnly
    }
    this.filterReserveOnlyList();
  }

  onTicketTypeChange(ticketType: string) {
    this.selectedTicketType = ticketType;
    this.filterReserveOnlyList();
  }

  private filterReserveOnlyList() {
    this.reserveOnlyWithReservationAndTicketTypeList = this.reserveOnlyList.filter(item => {
      const categoryMatch = this.selectedReservationCategory
        ? item.reservationCategory === this.selectedReservationCategory
        : true;

      if (!this.selectedTicketType) {
        return categoryMatch;
      }

      const ticketMatch = this.selectedTicketType
        ? item.type === this.selectedTicketType
        : true;

      return categoryMatch && ticketMatch;
    });

    // Reset 3rd dropdown if current value doesn't exist anymore
    if (!this.reserveOnlyWithReservationAndTicketTypeList.some(r => r.id === this.releaseForm.value.reservationId)) {
      this.releaseForm.patchValue({ reservationId: null });
    }
  }

}
