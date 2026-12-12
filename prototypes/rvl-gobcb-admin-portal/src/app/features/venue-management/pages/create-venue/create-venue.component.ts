import { Component, Input } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { VenueManagementService } from '../../services/venue-management.service';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { IVenueDetails } from '../../models/venue-details.model';

@Component({
  selector: 'app-create-venue',
  standalone: false,
  templateUrl: './create-venue.component.html',
  styleUrl: './create-venue.component.scss'
})
export class CreateVenueComponent {
  venueForm!: FormGroup;
  @Input() venueId: number = 0;
  venueImage: boolean = false;
  selectedVenueImage: File | null = null;
  svgMapImage: string = '';
  venueDetails: IVenueDetails | null = null;
  extractedSvgIds: string[] = [];
  isVenueAssigned: boolean = false;
  venueTypes = [
    { label: 'Stadium', value: 1 },
    { label: 'Exhibition Hall', value: 2 }
  ]

  constructor(
    private readonly fb: FormBuilder,
    private readonly venueManagementService: VenueManagementService,
    private readonly router: Router,
    private readonly messageService: MessageService,
    private readonly route: ActivatedRoute
  ) { }

  ngOnInit() {
    this.venueForm = this.fb.group({
      name: ['', [Validators.required, Validators.maxLength(80)]],
      location: ['', [Validators.required, Validators.maxLength(20)]],
      shortName: ['', [Validators.required, Validators.maxLength(15)]],
      type: ['', Validators.required],
      svgKeys: this.fb.array([]),
      svgMapImage: ['', Validators.required]
    });

    this.route.paramMap.subscribe(params => {
      const venueIdParam = params.get('venueId');
      this.venueId = venueIdParam ? Number(venueIdParam) : 0;
      if (this.venueId) {
        this.loadVenueDetails(this.venueId);
      }
    });
    if (this.venueDetails?.svgMapImage) {
      this.svgMapImage = this.venueDetails.svgMapImage;
    }
  }

  loadVenueDetails(venueId: number): void {
    this.venueManagementService.getVenueById(venueId).subscribe({
      next: (venue: IVenueDetails) => {
        this.isVenueAssigned = venue.isAssigned;
        this.venueDetails = venue;
        this.venueForm.patchValue({
          name: venue.name,
          location: venue.location,
          shortName: venue.shortName,
          type: this.mapTypeToValue(venue.type),
        }
        );
        if (venue.svgMapImage) {
          this.svgMapImage = venue.svgMapImage;
          this.fetchImageAsFile(venue.svgMapImage);
        }
      },
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: error?.error?.title || 'Failed to load venue details. Please try again.'
        });
      }
    });
  }

  fetchImageAsFile(imageUrl: string): void {
    fetch(imageUrl)
      .then(response => response.blob())
      .then(blob => {
        const file = new File([blob], 'venue-svgimage.svg', { type: 'image/svg+xml' });
        this.selectedVenueImage = file;
        this.venueForm.get('svgMapImage')?.setValue(file);
        this.venueForm.get('svgMapImage')?.updateValueAndValidity();
      })
      .catch(error => {
        console.error('Error fetching image:', error);
      });
  }

  private mapTypeToValue(type: string): number {
    const typeMapping: { [key: string]: number } = {
      'Stadium': 1,
      'Exhibition Hall': 2
    };
    return typeMapping[type] || 0;
  }

  get isUpdateMode(): boolean {
    return this.venueId !== 0;
  }

  onVenueImageSelected(file: File | null): void {
    this.selectedVenueImage = file;
    const svgMapImageControl = this.venueForm.get('svgMapImage');
    svgMapImageControl?.setValue(file);
    svgMapImageControl?.markAsDirty();
    svgMapImageControl?.updateValueAndValidity();
    this.venueForm.markAsDirty();
    // if (file) {
    //   const reader = new FileReader();
    //   reader.onload = () => {
    //     this.svgMapImage = reader.result as string;
    //   };
    //   reader.readAsDataURL(file);
    // }
    if (file) {
      const readerText = new FileReader();
      readerText.onload = () => {
        const svgContent = readerText.result as string;

        const parser = new DOMParser();
        const doc = parser.parseFromString(svgContent, 'image/svg+xml');
        const elementsWithId = doc.querySelectorAll('[id]');
        const ids = Array.from(elementsWithId).map(el => el.id);

        this.extractedSvgIds = ids;

        const readerDataUrl = new FileReader();
        readerDataUrl.onload = () => {
          this.svgMapImage = readerDataUrl.result as string;
        };
        readerDataUrl.readAsDataURL(file);
      };
      readerText.readAsText(file);
    }
  }

  updateSvgKeysFormArray(ids: string[]): void {
    const svgKeysArray = this.venueForm.get('svgKeys') as FormArray;
    svgKeysArray.clear();
    ids.forEach(id => svgKeysArray.push(this.fb.control(id)));
  }

  isValidateVenueImage(): boolean {
    if (!this.selectedVenueImage) {
      this.venueImage = true;
      return false;
    }
    return true;
  }

  onSubmit() {
    if (this.venueForm.invalid || (!this.selectedVenueImage && !this.svgMapImage)) {
      this.venueForm.markAllAsTouched();
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please fill all required fields correctly and select an image.',
      });
      return;
    }

    const venueData = this.venueForm.value;
    const formData = new FormData();
    formData.append('name', venueData.name.trim());
    formData.append('location', venueData.location.trim());
    formData.append('shortName', venueData.shortName.trim());
    formData.append('type', venueData.type.toString());
    this.extractedSvgIds.forEach(id => formData.append('svgKeys[]', id));
    if (this.selectedVenueImage) {
      formData.append('svgMapImageFile', this.selectedVenueImage);
    }

    if (this.venueId > 0) {
      formData.append('id', this.venueId.toString());
      this.venueManagementService.updateVenue(this.venueId, formData).subscribe({
        next: (response) => {
          this.messageService.add({
            severity: 'success',
            summary: 'Venue Updated',
            detail: 'Venue has been successfully updated!'
          });
          this.redirectAfterSubmit(venueData.type, response.id);
        },
        error: (error) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: error?.error?.title || 'Failed to update venue. Please try again.'
          });
        }
      });
    } else {
      this.venueManagementService.createVenue(formData).subscribe({
        next: (response) => {
          this.messageService.add({
            severity: 'success',
            summary: 'Venue Created',
            detail: 'Venue has been successfully created!'
          });
          this.redirectAfterSubmit(venueData.type, response.id);
        },
        error: (error) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: error?.error?.title || 'Failed to create venue. Please try again.'
          });
        }
      });
    }
  }

  redirectAfterSubmit(type: number, venueId: number): void {
    if (type === 2) {
      this.router.navigate(['/venue-management/exhibition-layout', venueId]);
    } else if (type === 1) {
      this.router.navigate(['/venue-management/gallery-details', venueId]);
    }
  }
}
