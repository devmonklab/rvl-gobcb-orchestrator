import { ChangeDetectorRef, Component } from '@angular/core';
import { ConfirmationService, MessageService, TreeNode } from 'primeng/api';
import { VenueManagementService } from '../../services/venue-management.service';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { nonEmptySeatsValidator } from '../../../../shared/validators/non-empty-seats.validator';
import { clearAllValidators } from '../../../../shared/validators/clearAllValidators';
import { duplicateLevelNameValidator } from '../../../../shared/validators/duplicate-level-name.validator';
import { duplicateBlockNameValidator } from '../../../../shared/validators/duplicate-block-name.validator';

@Component({
  selector: 'app-gallery-details',
  standalone: false,
  templateUrl: './gallery-details.component.html',
  styleUrl: './gallery-details.component.scss'
})
export class GalleryDetailsComponent {
  expandedGalleries: Set<number> = new Set();
  expandedBlocks: Set<string> = new Set();
  galleryForm!: FormGroup;
  venueDetails: any;
  venueId: number | null = null;
  isUpdateMode: boolean = false;
  galleryTreeTableData: TreeNode[] = [];
  isEditingName: { [key: number]: boolean } = {};
  isEditingSvgKey: { [key: number]: boolean } = {};
  isEditingBlockName: { [key: string]: boolean } = {};
  isEditingBlockSvgKey: { [key: string]: boolean } = {};
  isEditingLevelName: { [key: string]: boolean } = {};
  isEditingLevelSvgKey: { [key: string]: boolean } = {};
  isEditingLevelSeatCapacity: { [key: string]: boolean } = {};
  isSeatsDialogVisible: boolean = false;
  seatsValue: string = '';
  hasSeatsValue: boolean = false;
  selectedLevelKey: string = '';
  duplicateSeatsError: boolean = false;
  invalidSeatsError: boolean = false;
  duplicateWithPreviousError: boolean = false;
  manualCapacities: { [key: string]: number } = {};
  entryGates: any[] = [];
  miniGates: any[] = [];
  displayGateDialog: boolean = false;
  newGateCreated: boolean = false;
  gateForm!: FormGroup;
  createGateForm!: FormGroup;
  dialogSource: 'entry' | 'mini' = 'entry';
  showNewGateFields: boolean = false;
  isVenueAssigned: boolean = false;
  hasVenueRunningEvents: boolean = false;
  venueName: string = '';
  venueLocation: string = '';
  currentGates: any[] = [];
  existingSeats: string[] = [];
  noSuchSeatsError: boolean = false;
  isAddMode: boolean = true;
  stateOptions: any[] = [{ label: 'Add', value: true }, { label: 'Remove', value: false }];
  currentLevelContext: {
    venueId: number;
    venueGalleryId: number;
    galleryBlockId: number;
    blockLevelId: number;
  } | null = null;
  currentLevelIndices: {
    galleryIndex: number;
    blockIndex: number;
    levelIndex: number;
  } = {
      galleryIndex: 0,
      blockIndex: 0,
      levelIndex: 0,
    };
  hasFormChanges: boolean = false;
  validationSetupComplete: Set<string> = new Set();

  constructor(
    private readonly fb: FormBuilder,
    private readonly router: Router,
    private readonly route: ActivatedRoute,
    private readonly venueManagementService: VenueManagementService,
    private readonly messageService: MessageService,
    private readonly confirmationService: ConfirmationService,
    private readonly cd: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const venueIdParam = params.get('venueId');
      this.venueId = venueIdParam ? Number(venueIdParam) : null;
      if (this.venueId !== null) {
        this.loadLayout();
      } else {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No valid venue ID found in route parameters.'
        });
      }
    });
    this.galleryForm = this.fb.group({
      galleries: this.fb.array([])
    });
    this.gateForm = this.fb.group({
      gates: this.fb.array([])
    });

    // Track form changes - only after initial load
    this.galleryForm.valueChanges.subscribe(() => {
      // Only set hasFormChanges to true if form is dirty (user made changes)
      if (this.galleryForm.dirty) {
        this.hasFormChanges = true;
      }
    });
  }

  loadLayout(): void {
    this.venueManagementService.loadVenueLayout(Number(this.venueId)).subscribe((data) => {
      const venueGalleries = data.venueGalleries || [];
      this.isVenueAssigned = data?.isAssigned;
      this.venueName = data?.name;
      this.venueLocation = data?.location;
      this.sandboxSvgMap = data?.svgMapImage; // SANDBOX-ONLY: venue map panel
      this.galleryTreeTableData = venueGalleries.map((gallery: any) => ({
        data: { ...gallery, level: 'gallery' },
        children: (gallery.galleryBlocks || []).map((block: any) => ({
          data: { ...block, level: 'block' },
          children: (block.blockLevels || []).map((level: any) => ({
            data: { ...level, level: 'level' },
          })),
        })),
      }));
      this.getGallerydata();
      // Reset form changes flag when loading layout
      this.hasFormChanges = false;
      // Clear validation setup tracking
      this.validationSetupComplete.clear();
      // Mark form as pristine after loading data
      this.galleryForm.markAsPristine();
    });

    this.checkForRunningEvents(this.venueId!);
  }

  checkForRunningEvents(venueId: number): void {
    this.venueManagementService.checkVenueHasRunningEvents(venueId).subscribe((response: boolean) => {
      this.hasVenueRunningEvents = response;
    });
  }

  getGallerydata(): void {
    const galleriesArray = this.galleryForm.get('galleries') as FormArray;
    this.galleryTreeTableData.forEach((galleryNode, galleryIndex) => {
      const galleryGroup = this.createGallery(galleryNode.data);
      galleriesArray.push(galleryGroup);
      const blocksArray = galleryGroup.get('galleryBlocks') as FormArray;
      galleryNode.children?.forEach((blockNode, blockIndex) => {
        const blockGroup = this.createBlock(blockNode.data, galleryNode.data.venueId, galleryNode.data.id);
        blocksArray.push(blockGroup);
        const levelsArray = blockGroup.get('blockLevels') as FormArray;
        blockNode.children?.forEach((levelNode, levelIndex) => {
          const levelGroup = this.createLevel(levelNode.data, galleryNode.data.venueId, galleryNode.data.id, blockNode.data.id);
          levelsArray.push(levelGroup);
          
          // Fetch gate data for this level
          const blockLevelId = levelNode.data.id;
          if (blockLevelId) {
            this.fetchEntryGates(blockLevelId, galleryIndex, blockIndex, levelIndex);
            this.fetchMiniGates(blockLevelId, galleryIndex, blockIndex, levelIndex);
          }
        });
        // Setup duplicate validation for levels in this block
        this.setupLevelDuplicateValidation(galleryIndex, blockIndex);
      });
      // Setup duplicate validation for blocks in this gallery
      this.setupBlockDuplicateValidation(galleryIndex);
      
      const isActive = galleryNode.data.isActive !== undefined ? galleryNode.data.isActive : true;
      if (!isActive) {
        // Set all blocks and levels to inactive
        this.deactivateBlocksAndLevels(blocksArray);
      }

    });
  }

  createGallery(data: any = {}): FormGroup {
    const venueId = data.venueId || this.venueId;
    // Decide “active” up front
    const active = data.isActive !== undefined ? data.isActive : true;

    // Compute initial validator arrays
    const nameValidators = active
      ? [Validators.required, Validators.maxLength(50)]
      : [];
    const svgKeyValidators = active ? [Validators.required] : [];

    const formGroup = this.fb.group({
      id: [data.id || 0],
      venueId: [data.venueId || this.venueId],
      name: [data.name || '', nameValidators],
      svgKey: [data.svgKey || '', svgKeyValidators],
      seatType: [data.seatType || ''],
      isSeatMapped: [data.isSeatMapped !== undefined ? data.isSeatMapped : true],
      isSellable: [data.isSellable !== undefined ? data.isSellable : true],
      isActive: [data.isActive !== undefined ? data.isActive : true],
      ticketColor: [data.ticketColor || ''],
      galleryBlocks: this.fb.array([])
    });

    // Add conditional validation and state change handler
    formGroup.get('isActive')?.valueChanges.subscribe(isActive => {
      const nameControl = formGroup.get('name');
      const svgKeyControl = formGroup.get('svgKey');
      if (isActive) {
        nameControl?.setValidators([Validators.required, Validators.maxLength(50)]);
        svgKeyControl?.setValidators([Validators.required]);
      } else {
        nameControl?.clearValidators();
        svgKeyControl?.clearValidators();
        // Set all blocks and levels to inactive
        const blocksArray = formGroup.get('galleryBlocks') as FormArray;
        this.deactivateBlocksAndLevels(blocksArray);
      }
      nameControl?.updateValueAndValidity();
      svgKeyControl?.updateValueAndValidity();
    });

    return formGroup;
  }

  deactivateBlocksAndLevels(blocksArray: FormArray): void {
    blocksArray.controls.forEach(block => {
      block.get('isActive')?.setValue(false);
      const levelsArray = block.get('blockLevels') as FormArray;
      levelsArray.controls.forEach(level => {
        level.get('isActive')?.setValue(false);
      });
    });
  }

  createBlock(data: any = {}, venueId: number, venueGalleryId: number): FormGroup {
    // decide “active” up front
    const active = data.isActive !== undefined ? data.isActive : true;
    // compute initial validator arrays
    const nameValidators = active
      ? [Validators.required, Validators.maxLength(36)]
      : [];
    const svgKeyValidators = active
      ? [Validators.required]
      : [];

    const formGroup = this.fb.group({
      id: [data.id || 0],
      venueId: [data.venueId || venueId],
      venueGalleryId: [data.venueGalleryId || venueGalleryId],
      name: [data.name || '', nameValidators],
      svgKey: [data.svgKey || '', svgKeyValidators],
      isActive: [data.isActive !== undefined ? data.isActive : true],
      isSeatMapped: [data.isSeatMapped !== undefined ? data.isSeatMapped : true],
      isSellable: [data.isSellable !== undefined ? data.isSellable : true],
      galleryBlockEntryGates: this.fb.array([]),
      blockLevels: this.fb.array([])
    });

    // Add conditional validation and state change handler
    formGroup.get('isActive')?.valueChanges.subscribe(isActive => {
      const nameControl = formGroup.get('name');
      const svgKeyControl = formGroup.get('svgKey');
      if (isActive) {
        nameControl?.setValidators([Validators.required, Validators.maxLength(36)]);
        svgKeyControl?.setValidators([Validators.required]);
      } else {
        nameControl?.clearValidators();
        svgKeyControl?.clearValidators();
        // Set all levels to inactive
        const levelsArray = formGroup.get('blockLevels') as FormArray;
        levelsArray.controls.forEach(level => {
          level.get('isActive')?.setValue(false);
        });
      }
      nameControl?.updateValueAndValidity();
      svgKeyControl?.updateValueAndValidity();
    });

    return formGroup;
  }

  createLevel(data: any = {}, venueId: number, venueGalleryId: number, galleryBlockId: number): FormGroup {
    // decide “active” and “hasSeats” up front
    const active = data.isActive !== undefined ? data.isActive : true;
    const hasSeats = data.hasSeats !== undefined ? data.hasSeats : false;

    // compute initial validator arrays
    const nameValidators = active ? [Validators.required, Validators.maxLength(20)] : [];
    const svgKeyValidators = active ? [Validators.required] : [];
    const capValidators = active ? [Validators.required, Validators.min(1)] : [];
    const seatsValidators = (active && hasSeats) ? [nonEmptySeatsValidator()] : [];

    const formGroup = this.fb.group({
      id: [data.id || 0],
      venueId: [data.venueId || venueId],
      venueGalleryId: [data.venueGalleryId || venueGalleryId],
      galleryBlockId: [data.galleryBlockId || galleryBlockId],
      name: [data.name || '', nameValidators],
      svgKey: [data.svgKey || '', svgKeyValidators],
      seatingCapacity: [data.seatingCapacity || 0, capValidators],
      hasSeats: [hasSeats],
      seats: [hasSeats ? data.seats || null : null, seatsValidators],
      isActive: [active],
      isSeatMapped: [data.isSeatMapped !== undefined ? data.isSeatMapped : true],
      isSellable: [data.isSellable !== undefined ? data.isSellable : true],
      blockLevelEntrieGates: this.fb.array([]),
      blockLevelMiniGates: this.fb.array([])
    });

    // Add conditional validation
    formGroup.get('isActive')?.valueChanges.subscribe(isActive => {
      const nameControl = formGroup.get('name');
      const svgKeyControl = formGroup.get('svgKey');
      const seatingCapacityControl = formGroup.get('seatingCapacity');
      const seatsControl = formGroup.get('seats');
      if (isActive) {
        nameControl?.setValidators([Validators.required, Validators.maxLength(20)]);
        svgKeyControl?.setValidators([Validators.required]);
        seatingCapacityControl?.setValidators([Validators.required, Validators.min(1)]);
        if (formGroup.get('hasSeats')?.value) {
          seatsControl?.setValidators([nonEmptySeatsValidator()]);
        } else {
          seatsControl?.clearValidators();
        }

      } else {
        nameControl?.clearValidators();
        svgKeyControl?.clearValidators();
        seatingCapacityControl?.clearValidators();
        seatsControl?.clearValidators();
      }
      nameControl?.updateValueAndValidity();
      svgKeyControl?.updateValueAndValidity();
      seatingCapacityControl?.updateValueAndValidity();
      seatsControl?.updateValueAndValidity();
    });

    // Add conditional validation for hasSeats
    formGroup.get('hasSeats')?.valueChanges.subscribe(hasSeats => {
      const seatsControl = formGroup.get('seats');
      if (hasSeats && active) {
        seatsControl?.setValidators([nonEmptySeatsValidator()]);
      } else {
        seatsControl?.clearValidators();
      }
      seatsControl?.updateValueAndValidity();
    });

    return formGroup;
  }

  setupLevelDuplicateValidation(galleryIndex: number, blockIndex: number): void {
    const validationKey = `level-${galleryIndex}-${blockIndex}`;
    
    // Skip if already set up
    if (this.validationSetupComplete.has(validationKey)) {
      return;
    }
    
    const levels = this.getLevels(galleryIndex, blockIndex);
    
    levels.controls.forEach((levelControl, levelIndex) => {
      const nameControl = levelControl.get('name');
      if (nameControl) {
        const isActive = levelControl.get('isActive')?.value;
        
        if (isActive) {
          // Get current validators (required, maxlength)
          const baseValidators = [Validators.required, Validators.maxLength(20)];
          
          // Add duplicate validator
          nameControl.setValidators([
            ...baseValidators,
            duplicateLevelNameValidator(levels)
          ]);
        }
        
        nameControl.updateValueAndValidity();
      }
    });
    
    this.validationSetupComplete.add(validationKey);
  }

  setupBlockDuplicateValidation(galleryIndex: number): void {
    const validationKey = `block-${galleryIndex}`;
    
    // Skip if already set up
    if (this.validationSetupComplete.has(validationKey)) {
      return;
    }
    
    const blocks = this.getBlocks(galleryIndex);
    
    blocks.controls.forEach((blockControl, blockIndex) => {
      const nameControl = blockControl.get('name');
      if (nameControl) {
        const isActive = blockControl.get('isActive')?.value;
        
        if (isActive) {
          // Get current validators (required, maxlength)
          const baseValidators = [Validators.required, Validators.maxLength(36)];
          
          // Add duplicate validator
          nameControl.setValidators([
            ...baseValidators,
            duplicateBlockNameValidator(blocks)
          ]);
        }
        
        nameControl.updateValueAndValidity();
      }
    });
    
    this.validationSetupComplete.add(validationKey);
  }

  createDefaultBlock(venueId: number, venueGalleryId: number): FormGroup {
    return this.fb.group({
      id: [0],
      venueId: [venueId],
      venueGalleryId: [venueGalleryId],
      name: [''],
      svgKey: [''],
      isActive: [true],
      isSeatMapped: [true],
      isSellable: [true],
      galleryBlockEntryGates: this.fb.array([]),
      blockLevels: this.fb.array([])
    });
  }

  createDefaultLevel(venueId: number, venueGalleryId: number, galleryBlockId: number): FormGroup {
    return this.fb.group({
      id: [0],
      venueId: [venueId],
      venueGalleryId: [venueGalleryId],
      galleryBlockId: [galleryBlockId],
      name: [''],
      svgKey: [''],
      isActive: [true],
      seatingCapacity: [0],
      hasSeats: [false],
      seats: [null],
      isSeatMapped: [true],
      isSellable: [true],
      blockLevelEntrieGates: this.fb.array([]),
      blockLevelMiniGates: this.fb.array([])
    });
  }

  get galleries(): FormArray {
    return this.galleryForm.get('galleries') as FormArray;
  }

  getGalleryGroup(index: number): FormGroup {
    return this.galleries.at(index) as FormGroup;
  }

  addGallery(): void {
    this.galleries.push(this.createGallery());
  }

  getBlocks(galleryIndex: number): FormArray {
    return this.galleries.at(galleryIndex).get('galleryBlocks') as FormArray;
  }

  getBlockEntryGates(galleryIndex: number, blockIndex: number): FormArray {
    return (this.galleries.at(galleryIndex).get('galleryBlocks') as FormArray).at(blockIndex).get('galleryBlockEntryGates') as FormArray;
  }

  getBlockEntryGateGroup(galleryIndex: number, blockIndex: number, entryGateIndex: number): FormGroup {
    return this.getBlockEntryGates(galleryIndex, blockIndex).at(entryGateIndex) as FormGroup;
  }

  showRemoveGalleryIcon(): boolean {
    return this.galleries.controls.some((gallery) => gallery.get('id')?.value === 0);
  }

  removeGalleryWithIdZero(): void {
    const index = this.galleries.controls.findIndex((gallery) => gallery.get('id')?.value === 0);
    if (index !== -1) {
      this.confirmationService.confirm({
        message: 'Are you sure you want to remove this gallery?',
        header: 'Confirm Removal',
        icon: 'pi pi-exclamation-triangle',
        accept: () => {
          this.galleries.removeAt(index);
          this.messageService.add({
            severity: 'success',
            summary: 'Removed',
            detail: 'Gallery removed successfully.'
          });
        },
        reject: () => { },
      });
    }
  }

  removeBlock(galleryIndex: number, blockIndex: number): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to remove this block?',
      header: 'Confirm Removal',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.getBlocks(galleryIndex).removeAt(blockIndex);
        this.messageService.add({
          severity: 'success',
          summary: 'Removed',
          detail: 'Block removed successfully.'
        });
      },
      reject: () => { },
    });
  }

  getBlockGroup(galleryIndex: number, blockIndex: number): FormGroup {
    return this.getBlocks(galleryIndex).at(blockIndex) as FormGroup;
  }

  getLevels(galleryIndex: number, blockIndex: number): FormArray {
    return this.getBlocks(galleryIndex).at(blockIndex).get('blockLevels') as FormArray;
  }

  getLevelGroup(galleryIndex: number, blockIndex: number, levelIndex: number): FormGroup {
    return this.getLevels(galleryIndex, blockIndex).at(levelIndex) as FormGroup;
  }

  addBlock(galleryIndex: number): void {
    const galleryGroup = this.getGalleryGroup(galleryIndex);
    const venueId = galleryGroup.get('venueId')?.value;
    const venueGalleryId = galleryGroup.get('id')?.value;
    const blocks = this.getBlocks(galleryIndex);
    blocks.push(this.createBlock({}, venueId, venueGalleryId));
    // Setup duplicate validation for all blocks in this gallery after adding new block
    this.setupBlockDuplicateValidation(galleryIndex);
  }

  addLevel(galleryIndex: number, blockIndex: number): void {
    const blockGroup = this.getBlockGroup(galleryIndex, blockIndex);
    const venueId = blockGroup.get('venueId')?.value;
    const venueGalleryId = blockGroup.get('venueGalleryId')?.value;
    const galleryBlockId = blockGroup.get('id')?.value;
    const levels = this.getLevels(galleryIndex, blockIndex);
    levels.push(this.createLevel({}, venueId, venueGalleryId, galleryBlockId));
    // Setup duplicate validation for all levels in this block after adding new level
    this.setupLevelDuplicateValidation(galleryIndex, blockIndex);
  }

  createBlockLevelEntryGates(): FormGroup {
    return this.fb.group({
      venueId: this.venueId,
      name: [''],
      isActive: [true]
    });
  }

  createDefaultEntryGate(): FormGroup {
    return this.fb.group({
      id: [0],
      galleryBlockId: [0],
      name: ['']
    });
  }

  get gateFormArray(): FormArray {
    return this.gateForm.get('gates') as FormArray;
  }

  openGateDialog(
    gates: any[],
    source: 'entry' | 'mini',
    levelContext: { venueId: number; venueGalleryId: number; galleryBlockId: number; blockLevelId: number },
    indeces: { galleryIndex: number; blockIndex: number; levelIndex: number }
  ): void {
    this.currentLevelIndices = {
      galleryIndex: indeces.galleryIndex,
      blockIndex: indeces.blockIndex,
      levelIndex: indeces.levelIndex,
    };
    this.dialogSource = source;
    this.currentLevelContext = levelContext;
    this.currentGates = [...gates];
    this.gateForm.reset();
    const gateFormArray = this.gateForm.get('gates') as FormArray;
    while (gateFormArray.length) {
      gateFormArray.removeAt(0);
    }
    this.currentGates.forEach((gate) => {
      gateFormArray.push(
        this.fb.group({
          id: [gate.id || 0],
          name: [gate.name],
          isActive: [gate.isActive],
        })
      );
    });

    this.cd.detectChanges();
    this.displayGateDialog = true;
  }
  openSeatsDialog(i: number, j: number, k: number,
    levelContext: { venueId: number, venueGalleryId: number, galleryBlockId: number, blockLevelId: number }) {
    this.currentLevelContext = levelContext;
    const level = this.getLevelGroup(i, j, k);
    if (level?.get('hasSeats')?.value === true) {
      this.selectedLevelKey = `${i}-${j}-${k}`;
      this.seatsValue = '';
      this.existingSeats = (level.get('seats')?.value || '').split(',').map((s: any) => s.trim().toUpperCase()).filter((s: any) => s);
      this.hasSeatsValue = level.get('hasSeats')?.value || false;
      this.isAddMode = true; // Reset to Add mode every time dialog openwor
      this.validateSeats();
      this.isSeatsDialogVisible = true;
    }
  }

  confirmSeats() {
    if (this.isAddMode) {
      this.addSeats();
    } else {
      this.removeSeats();
    }
  }
  addSeats() {
    this.noSuchSeatsError = false;
    if (this.duplicateSeatsError || this.invalidSeatsError) return;

    const newSeats = this.seatsValue.split(',').map(s => s.trim().toUpperCase()).filter(s => s);
    const uniqueNewSeats = newSeats.filter(seat => !this.existingSeats.includes(seat));

    if (uniqueNewSeats.length !== newSeats.length) {
      this.duplicateWithPreviousError = true;
      return;
    }

    this.existingSeats = [...this.existingSeats, ...uniqueNewSeats];
    this.updateSeats();
    this.messageService.add({
      severity: 'success',
      summary: 'Seats Added',
      detail: 'Seats have been added successfully.'
    });
  }

  removeSeats() {
    this.noSuchSeatsError = false;
    const seatsToRemove = this.seatsValue.split(',').map(s => s.trim().toUpperCase()).filter(s => s);
    const validSeatsToRemove = seatsToRemove.filter(seat => this.existingSeats.includes(seat));

    if (validSeatsToRemove.length !== seatsToRemove.length) {
      this.noSuchSeatsError = true;
      return;
    }

    this.existingSeats = this.existingSeats.filter(seat => !validSeatsToRemove.includes(seat));
    this.updateSeats();
    this.messageService.add({
      severity: 'success',
      summary: 'Seats Removed',
      detail: 'Seats have been removed successfully.'
    });
  }

  updateSeats() {
    const [i, j, k] = this.selectedLevelKey.split('-').map(Number);
    const level = this.getLevelGroup(i, j, k);
    if (level) {
      level.get('seats')?.setValue(this.existingSeats.join(','));
      level.get('hasSeats')?.setValue(this.hasSeatsValue);
      level.get('seatingCapacity')?.setValue(this.existingSeats.length);
      level.markAsDirty();
      // Ensure Save Layout button is enabled after seat changes
      this.hasFormChanges = true;
    }
    this.isSeatsDialogVisible = false;
  }

  storeManualCapacity(i: number, j: number, k: number, value: number) {
    const key = `${i}-${j}-${k}`;
    this.manualCapacities[key] = Number(value) || 0;
  }

  onHasSeatsChange(event: any, i: number, j: number, k: number): void {
    const checked = event.checked;
    const level = this.getLevelGroup(i, j, k);

    if (!checked) {
      this.confirmationService.confirm({
        message: 'Are you sure you want to remove seat numbers?',
        header: 'Confirmation',
        icon: 'pi pi-info-circle',
        acceptButtonStyleClass: 'p-button-danger p-button-text',
        acceptIcon: 'none',
        accept: () => {
          level.get('hasSeats')?.setValue(false);
          this.clearSeatsAndCapacity(i, j, k);
          this.messageService.add({
            severity: 'info',
            summary: 'Confirmed',
            detail: 'Seat numbers deleted',
          });
        },
        reject: () => {
          level.get('hasSeats')?.setValue(true);
        }
      });
    }
  }

  clearSeatsAndCapacity(i: number, j: number, k: number): void {
    const level = this.getLevelGroup(i, j, k);
    if (level) {
      level.get('seats')?.setValue(null);
      level.get('seatingCapacity')?.setValue(0);
      level.markAsDirty();
      // Ensure Save Layout button is enabled after clearing seats
      this.hasFormChanges = true;
    }
  }

  validateSeats(): void {
    this.noSuchSeatsError = false;
    const [i, j, k] = this.selectedLevelKey.split('-').map(Number);
    const level = this.getLevelGroup(i, j, k);
    const existingSeatStr = level.get('seats')?.value || '';
    const trimmed = this.seatsValue.trim();
    const seatPattern = /^[A-Z]+[0-9]+$/;
    const startsOrEndsWithComma = trimmed.startsWith(',') || trimmed.endsWith(',');
    const containsLowercase = /[a-z]/.test(this.seatsValue);
    const seatsArray = trimmed.split(',').map((s: string) => s.trim()).filter((s: string) => s !== '');
    const uniqueSeats = new Set(seatsArray);
    const hasInvalidFormat = seatsArray.some(seat => !seatPattern.test(seat));
    const previousSeatsArray = existingSeatStr.trim().split(',').map((s: string) => s.trim()).filter((s: string) => s !== '');
    this.duplicateWithPreviousError = seatsArray.some(seat => previousSeatsArray.includes(seat));
    this.duplicateSeatsError = seatsArray.length !== uniqueSeats.size;
    this.invalidSeatsError = hasInvalidFormat || startsOrEndsWithComma || containsLowercase;
    if (!this.isAddMode && seatsArray.length > 0) {
      const notFound = seatsArray.some(seat => !this.existingSeats.includes(seat));
      this.noSuchSeatsError = notFound;
    }
  }

  onDialogClose(): void {
    this.displayGateDialog = false;
    this.gateForm.reset();
    const gateFormArray = this.gateForm.get('gates') as FormArray;
    while (gateFormArray.length) {
      gateFormArray.removeAt(0);
    }
    this.newGateCreated = false;
    this.currentGates = [];
    this.currentLevelContext = null;
    this.cd.detectChanges();
  }

  removeLevel(galleryIndex: number, blockIndex: number, levelIndex: number): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to remove this level?',
      header: 'Confirm Removal',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.getLevels(galleryIndex, blockIndex).removeAt(levelIndex);
        this.messageService.add({
          severity: 'success',
          summary: 'Removed',
          detail: 'Level removed successfully.',
        });
      },
      reject: () => { },
    });
  }

  getGalleryCapacity(galleryIndex: number): number {
    return this.getBlocks(galleryIndex).controls.reduce((galleryTotal, blockCtrl, i) => {
      return galleryTotal + this.getBlockCapacity(galleryIndex, i);
    }, 0);
  }

  getBlockCapacity(galleryIndex: number, blockIndex: number): number {
    const levels = this.getLevels(galleryIndex, blockIndex).controls;
    return levels.reduce((total, levelCtrl) => {
      const cap = +levelCtrl.get('seatingCapacity')?.value || 0;
      return total + cap;
    }, 0);
  }

  getLevelEntryGates(i: number, j: number, k: number): FormArray {
    return this.getLevelGroup(i, j, k).get('blockLevelEntrieGates') as FormArray;
  }

  getLevelMiniGates(i: number, j: number, k: number): FormArray {
    return this.getLevelGroup(i, j, k).get('blockLevelMiniGates') as FormArray;
  }
  getLevelEntryGateGroup(i: number, j: number, k: number, l: number): FormGroup {
    return this.getLevelEntryGates(i, j, k).at(l) as FormGroup;
  }

  getLevelMiniGateGroup(i: number, j: number, k: number, l: number): FormGroup {
    return this.getLevelMiniGates(i, j, k).at(l) as FormGroup;
  }

  getDialogHeaderInfo(): string {
    if (!this.currentLevelContext) return '';

    const galleryGroup = this.getGalleryGroupById(this.currentLevelContext.venueGalleryId);
    if (!galleryGroup) return 'Unknown Gallery > Unknown Block > Unknown Level';

    const blockGroup = this.getBlockGroupById(this.currentLevelContext.galleryBlockId, galleryGroup);
    if (!blockGroup) return 'Unknown Gallery > Unknown Block > Unknown Level';

    const levelGroup = this.getLevelGroupById(this.currentLevelContext.blockLevelId, blockGroup);
    if (!levelGroup) return 'Unknown Gallery > Unknown Block > Unknown Level';

    const galleryName = galleryGroup.get('name')?.value || 'Unknown Gallery';
    const blockName = blockGroup.get('name')?.value || 'Unknown Block';
    const levelName = levelGroup.get('name')?.value || 'Unknown Level';

    return `${galleryName} > ${blockName} > ${levelName}`;
  }

  getGalleryGroupById(venueGalleryId: number): FormGroup | null {
    return (this.galleries.controls.find((g) => g.get('id')?.value === venueGalleryId) as FormGroup) || null;
  }

  getBlockGroupById(galleryBlockId: number, galleryGroup: FormGroup): FormGroup | null {
    const blocks = galleryGroup.get('galleryBlocks') as FormArray;
    return (blocks.controls.find((b) => b.get('id')?.value === galleryBlockId) as FormGroup) || null;
  }

  getLevelGroupById(blockLevelId: number, blockGroup: FormGroup): FormGroup | null {
    const levels = blockGroup.get('blockLevels') as FormArray;
    return (levels.controls.find((l) => l.get('id')?.value === blockLevelId) as FormGroup) || null;
  }

  fetchEntryGates(blockLevelId: number, galleryIndex: number, blockIndex: number, levelIndex: number): void {
    this.venueManagementService.getEntryGates(blockLevelId).subscribe((gates: any[]) => {
      const entryGateFormArray = this.getLevelEntryGates(galleryIndex, blockIndex, levelIndex);
      entryGateFormArray.clear();

      gates.forEach((gate) => {
        entryGateFormArray.push(
          this.fb.group({
            id: [gate.id || 0],
            name: [gate.name],
            isActive: [gate.isActive],
          })
        );
      });
    });
  }

  fetchMiniGates(blockLevelId: number, galleryIndex: number, blockIndex: number, levelIndex: number): void {
    this.venueManagementService.getMiniGates(blockLevelId).subscribe((gates: any[]) => {
      const miniGateFormArray = this.getLevelMiniGates(galleryIndex, blockIndex, levelIndex);
      miniGateFormArray.clear();

      gates.forEach((gate) => {
        miniGateFormArray.push(
          this.fb.group({
            id: [gate.id || 0],
            name: [gate.name],
            isActive: [gate.isActive],
          })
        );
      });
    });
  }

  toggleGallery(index: number): void {
    if (this.expandedGalleries.has(index)) {
      this.expandedGalleries.delete(index);
    } else {
      this.expandedGalleries.add(index);
    }
  }

  toggleBlock(galleryIndex: number, blockIndex: number): void {
    const blockKey = `${galleryIndex}-${blockIndex}`;
    if (this.expandedBlocks.has(blockKey)) {
      this.expandedBlocks.delete(blockKey);
    } else {
      this.expandedBlocks.add(blockKey);
      const levels = this.getLevels(galleryIndex, blockIndex);
      levels.controls.forEach((level, levelIndex) => {
        const blockLevelId = level.get('id')?.value;
        if (blockLevelId) {
          this.fetchEntryGates(blockLevelId, galleryIndex, blockIndex, levelIndex);
          this.fetchMiniGates(blockLevelId, galleryIndex, blockIndex, levelIndex);
        }
      });
    }
  }

  toggleEdit(field: string, galleryIndex: number, blockIndex?: number, levelIndex?: number): void {
    const key =
      blockIndex !== undefined && levelIndex !== undefined
        ? `${galleryIndex}-${blockIndex}-${levelIndex}`
        : blockIndex !== undefined
          ? `${galleryIndex}-${blockIndex}`
          : galleryIndex.toString();

    switch (field) {
      case 'galleryName':
        this.isEditingName[galleryIndex] = !this.isEditingName[galleryIndex];
        break;
      case 'blockName':
        this.isEditingBlockName[key] = !this.isEditingBlockName[key];
        break;
      case 'levelName':
        this.isEditingLevelName[key] = !this.isEditingLevelName[key];
        break;
      case 'gallerySvgKey':
        this.isEditingSvgKey[galleryIndex] = !this.isEditingSvgKey[galleryIndex];
        break;
      case 'blockSvgKey':
        this.isEditingBlockSvgKey[key] = !this.isEditingBlockSvgKey[key];
        break;
      case 'levelSvgKey':
        this.isEditingLevelSvgKey[key] = !this.isEditingLevelSvgKey[key];
        break;
      case 'levelSeatCapacity':
        this.isEditingLevelSeatCapacity[key] = !this.isEditingLevelSeatCapacity[key];
        break;
    }
  }

  addNewGate(): void {
    if (this.newGateCreated) return;
    this.gateFormArray.controls.forEach((control) => {
      control.get('isActive')?.setValue(false);
    });
    const newGateGroup = this.fb.group({
      id: [0],
      name: ['', [Validators.required, Validators.maxLength(36)]],
      isActive: [true],
    });
    this.gateFormArray.push(newGateGroup);
    this.newGateCreated = true;
  }

  toggleGateActivation(index: number): void {
    this.gateFormArray.controls.forEach((control, i) => {
      if (i !== index) {
        control.get('isActive')?.setValue(false);
      }
    });
  }

  onCapacityInput(event: Event, i: number, j: number, k: number): void {
    const inputElement = event.target as HTMLInputElement;
    const filteredValue = inputElement.value.replace(/[^0-9]/g, '');
    inputElement.value = filteredValue;
    this.getLevelGroup(i, j, k).get('seatingCapacity')?.setValue(filteredValue);
  }

  // submitGates(): void {
  //   if (!this.currentLevelContext) return;

  //   const allGates = this.gateFormArray.controls.map(control => ({
  //     id: control.get('id')?.value || 0,
  //     venueId: this.currentLevelContext!.venueId,
  //     venueGalleryId: this.currentLevelContext!.venueGalleryId,
  //     galleryBlockId: this.currentLevelContext!.galleryBlockId,
  //     blockLevelId: this.currentLevelContext!.blockLevelId,
  //     name: control.get('name')?.value,
  //     isActive: control.get('isActive')?.value
  //   }));

  //   this.venueManagementService.createGate(this.dialogSource, allGates).subscribe({
  //     next: (response) => {
  //       this.messageService.add({
  //         severity: 'success',
  //         summary: 'Success',
  //         detail: `${this.dialogSource === 'entry' ? 'Entry' : 'Mini'} gates updated successfully!`
  //       });
  //       const levelGroup = this.getLevelGroup(
  //         this.currentLevelContext!.venueGalleryId,
  //         this.currentLevelContext!.galleryBlockId,
  //         this.currentLevelContext!.blockLevelId
  //       );

  //       if (levelGroup) {
  //         const gatesArray = this.dialogSource === 'entry'
  //           ? levelGroup.get('blockLevelEntrieGates') as FormArray
  //           : levelGroup.get('blockLevelMiniGates') as FormArray;

  //         gatesArray.clear();
  //         response.filter((gate: any) => gate.isActive).forEach((gate: any) => {
  //           gatesArray.push(this.fb.group({
  //             name: [gate.name],
  //             isActive: [gate.isActive]
  //           }));
  //         });
  //       }
  //       this.onDialogClose();
  //       window.location.reload();
  //     },
  //     error: (error) => {
  //       console.error('Error updating gates:', error);
  //       this.messageService.add({
  //         severity: 'error',
  //         summary: 'Error',
  //         detail: error?.error?.title || `Failed to update ${this.dialogSource === 'entry' ? 'entry' : 'mini'} gates.`
  //       });
  //     }
  //   });
  // }

  submitGates(): void {
    if (!this.currentLevelContext) return;

    const isAnyGateActive = this.gateFormArray.controls.some(control => control.get('isActive')?.value);
    if (!isAnyGateActive) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: `At least one ${this.dialogSource === 'entry' ? 'Entry' : 'Mini'} gate must be active.`
      });
      return;
    }
    // Store current expansion state before refresh
    const currentGalleryIndex = this.currentLevelIndices.galleryIndex;
    const currentBlockIndex = this.currentLevelIndices.blockIndex;
    const currentLevelIndex = this.currentLevelIndices.levelIndex;

    const allGates = this.gateFormArray.controls.map((control) => {
      const trimmedName = control.get('name')?.value?.trim();
      control.get('name')?.setValue(trimmedName);
      
      return {
        id: control.get('id')?.value || 0,
        venueId: this.currentLevelContext!.venueId,
        venueGalleryId: this.currentLevelContext!.venueGalleryId,
        galleryBlockId: this.currentLevelContext!.galleryBlockId,
        blockLevelId: this.currentLevelContext!.blockLevelId,
        name: trimmedName,
        isActive: control.get('isActive')?.value,
      };
    });

    this.venueManagementService.createGate(this.dialogSource, allGates).subscribe({
      next: (response) => {
        const levelGroup = this.getLevelGroup(currentGalleryIndex, currentBlockIndex, currentLevelIndex);

        if (levelGroup) {
          const gatesArray =
            this.dialogSource === 'entry'
              ? (levelGroup.get('blockLevelEntrieGates') as FormArray)
              : (levelGroup.get('blockLevelMiniGates') as FormArray);

          gatesArray.clear();
          response.forEach((gate: any) => {
            gatesArray.push(
              this.fb.group({
                id: [gate.id],
                name: [gate.name],
                isActive: [gate.isActive],
              })
            );
          });
        }
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: `${this.dialogSource === 'entry' ? 'Entry' : 'Mini'} gates updated successfully!`,
        });
        this.onDialogClose();
      },
      error: (error) => {
        console.error('Error updating gates:', error);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: error?.error?.title || `Failed to update ${this.dialogSource === 'entry' ? 'entry' : 'mini'} gates.`,
        });
      },
    });
  }

  shouldDisableButton(): boolean {
    const galleriesArray = this.galleryForm.get('galleries') as FormArray;

    // Disable button if no changes made or if form is invalid
    if (!this.hasFormChanges || this.galleryForm.invalid) {
      return true;
    }

    // Check each gallery
    return galleriesArray.controls.some(gallery => {
      const isGalleryActive = gallery.get('isActive')?.value;

      // If gallery is active, check all its blocks and levels
      if (isGalleryActive) {
        // Check gallery's required fields
        const galleryName = gallery.get('name')?.value;
        const gallerySvgKey = gallery.get('svgKey')?.value;
        if (!galleryName || !gallerySvgKey) return true;

        // Check if gallery has at least one block
        const blocksArray = gallery.get('galleryBlocks') as FormArray;
        if (blocksArray.length === 0) return true;

        // Check all blocks in the gallery
        let hasActiveLevel = false;
        const blockValidationFailed = blocksArray.controls.some(block => {
          const isBlockActive = block.get('isActive')?.value;
          if (!isBlockActive) return false; // Skip validation for inactive blocks

          // Check block's required fields
          const blockName = block.get('name')?.value;
          const blockSvgKey = block.get('svgKey')?.value;
          if (!blockName || !blockSvgKey) return true;

          // Check if block has at least one level
          const levelsArray = block.get('blockLevels') as FormArray;
          if (levelsArray.length === 0) return true;

          // Only check levels if block is active
          if (isBlockActive) {
            // Check all levels in the block
            return levelsArray.controls.some(level => {
              const levelName = level.get('name')?.value;
              const levelSvgKey = level.get('svgKey')?.value;
              const isLevelActive = level.get('isActive')?.value;

              // If level is active, check its required fields
              if (isLevelActive) {
                if (!levelName || !levelSvgKey) return true;
                hasActiveLevel = true;
              }
              return false;
            });
          }
          return false;
        });

        // If no active level was found or block validation failed, disable the button
        return !hasActiveLevel || blockValidationFailed;
      }

      // If gallery is not active, only check its own fields
      return false;
    });
  }

  submitForm() {
    if (this.galleryForm.invalid) {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Please fill in all required fields correctly.',
      });
      return;
    }

    if (this.venueId === null) {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Invalid venue ID.',
      });
      return;
    }

    const venueData = {
      venueId: this.venueId,
      venueGalleries: this.galleryForm.value.galleries.map((gallery: any) => {
        const venueGalleryId = gallery.id || 0;
        if (!gallery.galleryBlocks || gallery.galleryBlocks.length === 0) {
          const defaultBlock = this.createDefaultBlock(this.venueId!, venueGalleryId).value;
          defaultBlock.blockLevels = [this.createDefaultLevel(this.venueId!, venueGalleryId, defaultBlock.id).value];
          gallery.galleryBlocks = [defaultBlock];
        } else {
          gallery.galleryBlocks = gallery.galleryBlocks.map((block: any) => {
            const galleryBlockId = block.id || 0;
            if (!block.blockLevels || block.blockLevels.length === 0) {
              block.blockLevels = [this.createDefaultLevel(this.venueId!, venueGalleryId, galleryBlockId).value];
            } else {
              block.blockLevels = block.blockLevels.map((level: any) => {
                return {
                  ...level,
                  seats: level.seats || null,
                  hasSeats: level.hasSeats || false,
                };
              });
            }
            return block;
          });
        }
        return gallery;
      }),
    };

    const venueId = this.venueId ? Number(this.venueId) : null;
    if (venueId === null) {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Invalid venue ID.',
      });
      return;
    }
    this.venueManagementService.createVenueLayout(venueData).subscribe({
      next: (response) => {
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Venue layout updated successfully!',
        });
        // Reset form changes flag to disable the Save Layout button
        this.hasFormChanges = false;
        // window.location.reload();
        // Replaced hard reload with data refresh to improve user experience
        const galleriesArray = this.galleryForm.get('galleries') as FormArray;
        galleriesArray.clear();
        this.loadLayout();
        // Mark form as pristine after successful save
        this.galleryForm.markAsPristine();
      },
      error: (error) => {
        console.error('Error updating venue layout:', error);
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: error?.error?.title || 'Failed to update venue layout.',
      });
    },
  });
}

  // SANDBOX-ONLY: venue map panel (src/app/sandbox/ui/venue-map.component.ts).
  // The map highlights the row the pointer is on; clicking a region expands and opens its row.
  sandboxMapKey: string = '';
  sandboxSvgMap: string = '';

  sandboxSelectRegion(regionId: string): void {
    const belongs = (key: string) => !!key && (regionId === key || regionId.startsWith(key + '_'));
    this.expandedGalleries.clear();
    this.expandedBlocks.clear();
    this.galleries.controls.forEach((gallery, i) => {
      if (!belongs(gallery.get('svgKey')?.value)) return;
      this.expandedGalleries.add(i);
      this.getBlocks(i).controls.forEach((block, j) => {
        if (belongs(block.get('svgKey')?.value)) this.expandedBlocks.add(`${i}-${j}`);
      });
    });
    this.sandboxMapKey = regionId;
    // The rows are rendered on the next change detection pass.
    setTimeout(() => {
      const row = document.querySelector(`tr[data-sandbox-key="${CSS.escape(regionId)}"]`);
      if (!(row instanceof HTMLElement)) return;
      row.scrollIntoView({ block: 'center', behavior: 'smooth' });
      row.classList.add('sandbox-row-focus');
      setTimeout(() => row.classList.remove('sandbox-row-focus'), 2500);
    });
  }
}