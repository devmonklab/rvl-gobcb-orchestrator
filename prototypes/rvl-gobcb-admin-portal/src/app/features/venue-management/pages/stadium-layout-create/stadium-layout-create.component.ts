import { Component, inject } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Gallery } from '../../models/gallery.model';
import { ActivatedRoute, Router } from '@angular/router';
import { VenueManagementService } from '../../services/venue-management.service';
import { MessageService, TreeNode } from 'primeng/api';


@Component({
  selector: 'app-stadium-layout-create',
  standalone: false,
  templateUrl: './stadium-layout-create.component.html',
  styleUrl: './stadium-layout-create.component.scss'
})
export class StadiumLayoutCreateComponent {
  galleryForm!: FormGroup;
  venueDetails: any;
  venueId: string | null = null;
  isUpdateMode: boolean = false;
  galleryTreeTableData: TreeNode[]=[];
  entryGateOptions = [
    { label: 'Southern Entry Gate - 1', value: 'Southern Entry Gate - 1' },
    { label: 'Southern Entry Gate - 2', value: 'Southern Entry Gate - 2' },
    { label: 'Northern Entry Gate - 1', value: 'Northern Entry Gate - 1' },
  ];

  constructor(
    private readonly fb: FormBuilder,
    private readonly router: Router,
    private readonly route: ActivatedRoute,
    private readonly venueManagementService: VenueManagementService,
    private readonly messageService: MessageService
  ) {}
  
  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      this.venueId = params.get('venueId');
      if (this.venueId) {
        this.venueDetails = this.loadVenueDetails(this.venueId);
      } else {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No venue ID found in route parameters.'
        })
      }
    });
    this.galleryForm = this.fb.group({
      galleries: this.fb.array([this.createGallery()])
    });
  }

  loadLayout(): void {
    this.venueManagementService.loadVenueLayout(Number(this.venueId)).subscribe((data) => {
      this.galleryTreeTableData = data.map((gallery: any) => ({
        data: { ...gallery, level: 'gallery' },
        children: (gallery.galleryBlocks || []).map((block: any) => ({
          data: { ...block, level: 'block' },
          children: (block.blockLevels || []).map((level: any) => ({
            data: { ...level, level: 'level' },
          })),
        })),
      }));
    });
  }

  populateFormWithExistingData(): void {
    const galleriesArray = this.galleryForm.get('galleries') as FormArray;
    this.galleryTreeTableData.forEach(galleryNode => {
      const galleryGroup = this.createGallery(galleryNode.data);
      galleriesArray.push(galleryGroup);
      const blocksArray = galleryGroup.get('galleryBlocks') as FormArray;
      galleryNode.children?.forEach(blockNode => {
        const blockGroup = this.createBlock(blockNode.data);
        blocksArray.push(blockGroup);
        const levelsArray = blockGroup.get('blockLevels') as FormArray;
        blockNode.children?.forEach(levelNode => {
          const levelGroup = this.createLevel(levelNode.data);
          levelsArray.push(levelGroup);
        });
      });
    });
  }

  createGallery(data: any = {}): FormGroup {
    return this.fb.group({
      name: [data.name || '', Validators.required],
      svgKey: [data.svgKey || '', Validators.required],
      seatType: [data.seatType || ''],
      isSeatMapped: [data.isSeatMapped || true],
      isSellable: [data.isSellable || true],
      isActive: [data.isActive || true],
      ticketColor: [data.ticketColor || ''],
      galleryBlocks: this.fb.array([])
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

  loadVenueDetails(venueId: string) {
  }

  getBlocks(galleryIndex: number): FormArray {
    return this.galleries.at(galleryIndex).get('galleryBlocks') as FormArray;
  }

  createBlock(data: any = {}): FormGroup {
    return this.fb.group({
      name: [data.name || '', Validators.required],
      svgKey: [data.svgKey || '', Validators.required],
      isSeatMapped: [data.isSeatMapped || true],
      isSellable: [data.isSellable || true],
      galleryBlockEntryGates: this.fb.array([]),
      blockLevels: this.fb.array([])
    });
  }

  removeBlock(galleryIndex: number, blockIndex: number): void {
    this.getBlocks(galleryIndex).removeAt(blockIndex);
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
    const blocks = this.getBlocks(galleryIndex);
    blocks.push(this.createBlock());
  }

  addLevel(galleryIndex: number, blockIndex: number): void {
    const levels = this.getLevels(galleryIndex, blockIndex);
    levels.push(this.createLevel());
  }

  createLevel(data: any = {}): FormGroup {
    return this.fb.group({
      name: [data.name || '', Validators.required],
      svgKey: [data.svgKey || '', Validators.required],
      seatingCapacity: [data.seatingCapacity || 0, Validators.required],
      isSeatMapped: [data.isSeatMapped || true],
      isSellable: [data.isSellable || true],
      blockLevelEntrieGates: this.fb.array([this.createBlockLevelEntryGates()]),
      blockLevelMiniGates: this.fb.array([this.createBlockLevelMiniGates()]),
    });
  }
  createBlockLevelEntryGates(): FormGroup {
    return this.fb.group({
      venueId: this.venueId,
      name: [''],
      isActive:[true]
    })
  }
  
  createBlockLevelMiniGates(): FormGroup {
    return this.fb.group({
      venueId: this.venueId,
      name: [''],
      isActive:[true]
    })
  }

  removeLevel(galleryIndex: number, blockIndex: number, levelIndex: number): void {
    this.getLevels(galleryIndex, blockIndex).removeAt(levelIndex);
  }

  getGalleryCapacity(galleryIndex: number): number {
    return this.getBlocks(galleryIndex).controls.reduce((galleryTotal, blockCtrl, i) => {
      return galleryTotal + this.getBlockCapacity(galleryIndex, i);
    }, 0);
  }

  getBlockCapacity(galleryIndex: number, blockIndex: number): number {
    const levels = this.getLevels(galleryIndex, blockIndex).controls;
    return levels.reduce((total, levelCtrl) => {
      const cap = +levelCtrl.get('seatCapacity')?.value || 0;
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

  toggleBlock(index: number) {
  }


  submitForm() {
    const venueData = {
      venueId: this.venueId,
      venueGalleries: this.galleryForm.value.galleries
    };

    this.venueManagementService.createVenueLayout(venueData).subscribe({
      next: (response) => {
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Venue layout created successfully!'
        });
        if (this.venueId) {
          this.router.navigate([`/venue-management/gallery-details/${this.venueId}`]);
        }
      },
      error: (error) => {
        console.error('Error creating venue layout:', error);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: error?.error?.title || 'Failed to create venue layout.'
        });
      }
    });
  }
}
