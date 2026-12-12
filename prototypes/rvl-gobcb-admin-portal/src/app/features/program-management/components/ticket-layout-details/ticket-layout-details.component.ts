import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TicketLayoutService } from '../../services/ticket-layout.service';
import { MessageService } from 'primeng/api';
import { Program } from '../../models/program.model';
import { ProgramManagementService } from '../../services/program-management.service';

@Component({
  selector: 'app-ticket-layout-details',
  standalone: false,
  templateUrl: './ticket-layout-details.component.html',
  styleUrl: './ticket-layout-details.component.scss',
})
export class TicketLayoutDetailsComponent {
  layoutId!: number;
  ticketForm: FormGroup;
  isPreviewVisible: boolean = false;
  currentPreviewUrl: string = '';
  layoutDetails: any;
  backPageTicketUrl: string | null = null;
  ticketSize: string = '';
  uploadedFiles: { [key: string]: File | null } = {
    userSingle: null,
    userMultiple: null,
    partnerSingle: null,
    partnerMultiple: null,
    complimentarySingle: null,
    complimentaryMultiple: null,
    backside: null,
  };
  //programList: any[] = [];
  venues: any[] = [];
  galleries: any[] = [];
  //filteredVenues: { id: number; name: string; programId: number }[] = [];
  filteredGalleries: { id: number; name: string; venueId: number }[] = [];
  uploadedFileUrls: { [key: string]: string | null } = {
    userSingle: null,
    userMultiple: null,
    partnerSingle: null,
    partnerMultiple: null,
    complimentarySingle: null,
    complimentaryMultiple: null,
    backside: null,
  };
  private ticketLayoutTypeMapping: { [key: string]: number } = {
    userSingle: 0,
    userMultiple: 1,
    partnerSingle: 2,
    partnerMultiple: 3,
    complimentarySingle: 4,
    complimentaryMultiple: 5,
    backside: 6,
  };
  //ticketTypes = ['Partner Sale', 'Complimentary'];
  ticketSizes = [
      { id: 'A4', name: 'A4' },
      { id: 'Vertical', name: 'Vertical' },
      { id: 'Horizontal', name: 'Horizontal' }
    ];
  programId: number = 0;
  venueId: number = 0;
  programData!: Program;
  pdfZoomValue: number = 0.68; // Default zoom value for PDF viewer
  pdfZoomValueForComplimentary: number = 0.9; // Default zoom value for Complimentary PDF viewer




  constructor(
    private route: ActivatedRoute,
    private fb: FormBuilder,
    private ticketLayoutService: TicketLayoutService,
    private messageService: MessageService,
    private readonly router: Router,
    private readonly programManagementService: ProgramManagementService
  ) {
    this.ticketForm = this.fb.group({
      //programId: ['', Validators.required],

      layoutName: ['', [Validators.required, this.noWhitespaceValidator.bind(this)]],
      //venueId: ['', Validators.required],
      galleryId: ['', Validators.required],
      ticketSize: ['', Validators.required],
      defaultText: [''],
      partnerSaleDefaultText: [''],
    });
  }

  noWhitespaceValidator(control: AbstractControl): ValidationErrors | null {
    const isWhitespace = (control.value || '').trim().length === 0;
    return !isWhitespace ? null : { whitespace: true };
  }

  canEditTicketSize(): boolean {
    // Check if there are active events for this layout
    // Backend should provide hasActiveEvents flag
    return !this.layoutDetails?.hasActiveEvents;
  }

  ngOnInit(): void {
    this.layoutId = +this.route.snapshot.paramMap.get('id')!;
    this.fetchLayoutDetails();
    //this.fetchPrograms();
  }
  fetchProgram(programId: any) {
    this.programManagementService.getProgramById(programId).subscribe((res: Program) => {
      this.programData = res;
    });
  }

  // fetchPrograms(): void {
  //   this.ticketLayoutService.getProgram().subscribe({
  //     next: (response) => {
  //       this.programList = response;
  //       this.programId = this.ticketForm.value.programId;
  //       this.venueId = this.ticketForm.value.venueId;
  //       if (this.ticketForm.value.programId) {
  //         this.onProgramChange();
  //       }
  //     },
  //     error: (error) => {
  //       console.error('Error fetching programs:', error);
  //     }
  //   });
  // }

  openPreview(previewUrl: string | null) {
    if (previewUrl) {
      this.currentPreviewUrl = previewUrl;
      this.isPreviewVisible = true;
    } else {
      console.error('Preview URL is null or undefined');
    }
  }

  fetchLayoutDetails(): void {
    this.ticketLayoutService.getTicketLayoutById(this.layoutId).subscribe({
      next: (response) => {
        if (!response) {
          console.error('Layout details not found.');
          return;
        }

        this.layoutDetails = response;
        if (this.layoutDetails != null) {
          this.programId = this.layoutDetails.programId;
          this.venueId = this.layoutDetails.venueId;
          if (this.layoutDetails.ticketSize == "POS"){
            this.pdfZoomValue = 0.4; // Set default zoom value for POS
            this.pdfZoomValueForComplimentary = 0.5; // Set default zoom value for POS Complimentary
          }
          if (this.layoutDetails.ticketSize == "Horizontal") {
            this.pdfZoomValue = 1.0; // Set default zoom value for Horizontal
            this.pdfZoomValueForComplimentary = 1.1; // Set default zoom value for Horizontal Complimentary
          }
        }
        this.ticketForm.patchValue({
          //programId: this.layoutDetails.programId || null,
          layoutName: this.layoutDetails.ticketLayoutName || '',
          //venueId: this.layoutDetails.venueId || null,
          galleryId: this.layoutDetails.venueGalleryId || null,
          //ticketType: this.layoutDetails.ticketType || '',
          ticketSize: this.layoutDetails.ticketSize || 'Default',
          defaultText: this.layoutDetails.defaultText || '',
          partnerSaleDefaultText: this.layoutDetails.partnerSaleDefaultText || '',
        });
        this.backPageTicketUrl = this.layoutDetails.backPageTicketUrl || null;

        this.ticketLayoutService.getGalleriesByProgramAndVenueId(this.programId,this.layoutDetails.venueId).subscribe({
          next: (galleries) => {
             this.galleries = galleries || [];
             this.filteredGalleries = this.galleries.map((gallery: any) => ({
              id: gallery.venueGallery.id,
              name: gallery.venueGallery.name,
              venueId: gallery.venueGallery.venueId
            }));
            this.ticketForm.patchValue({
              venueId: this.layoutDetails.venueId || null,
              galleryId: this.layoutDetails.venueGalleryId || null,
            });
          },
          error: (error) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: error?.error?.title || 'Failed to fetch galleries.',
            });
          },
        });
        this.programManagementService.getProgramById(this.layoutDetails.programId).subscribe((res: Program) => {
          this.programData = res;
        });

      },
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: error?.error?.title || 'Failed to fetch layout details.',
        });
      },
    });
  }

  handleFileUpload(event: any, key: string, fileUploadRef?: any) {
    if (event.files && event.files.length > 0) {
      const file = event.files[0];
      this.uploadedFiles[key] = file;
      this.uploadedFileUrls[key] = URL.createObjectURL(file);
      this.uploadFile(key);
      if (fileUploadRef) {
        fileUploadRef.clear();
      }
    } else {
      this.messageService.add({
        severity: 'warn',
        summary: 'Wrong File Type',
        detail: 'Only PDF format is allowed',
      });
    }
  }

  // onProgramChange() {
  //   const selectedProgramId = this.ticketForm.value.programId;
  //   this.ticketLayoutService.getVenuesByProgramId(selectedProgramId).subscribe({
  //     next: (response) => {
  //       console.log('Venues Response:', response);
  //       this.venues = response;
  //       this.filteredVenues = this.venues;
  //       this.filteredGalleries = [];
  //       this.ticketForm.patchValue({
  //         venueId: null,
  //         galleryId: null,
  //       });
  //     },
  //     error: (error) => {
  //       console.error('Error fetching venues:', error);
  //     }
  //   });
  // }

  // onVenueChange() {
  //   const selectedVenueId = this.ticketForm.value.venueId;
  //   this.ticketLayoutService.getGalleriesByVenueId(selectedVenueId).subscribe({
  //     next: (response) => {
  //       console.log('Galleries Response:', response);
  //       this.galleries = response;
  //       this.filteredGalleries = this.galleries;
  //       this.ticketForm.patchValue({
  //         galleryId: null,
  //       });
  //     },
  //     error: (error) => {
  //       console.error('Error fetching galleries:', error);
  //     },
  //   });
  // }

  uploadFile(key: string) {
    if (!this.layoutId) {
      this.messageService.add({
        severity: 'error',
        summary: 'Upload Failed',
        detail: 'Layout ID is not available.',
      });
      return;
    }

    const file = this.uploadedFiles[key];
    if (file) {
      const ticketLayoutType = this.ticketLayoutTypeMapping[key];
      const formData = new FormData();
      formData.append('file', file);

      this.ticketLayoutService.uploadFile(this.layoutId, ticketLayoutType, formData).subscribe({
        next: (response) => {
          this.messageService.add({
            severity: 'success',
            summary: 'Upload Successful',
            detail: `File uploaded for ${key}.`,
          });
          const fileUrl = URL.createObjectURL(file);
          this.updateUrl(key, fileUrl);
          this.fetchLayoutDetails();
        },
        error: (error) => {
          console.error('Upload API Error:', error);

          let errorMessage = `Failed to upload file for ${key}.`;

          if (error?.error?.title?.includes('not found')) {
            errorMessage = 'The ticket layout could not be found. Please refresh the page and try again.';
          } else if (error?.error?.title?.includes('file not found')) {
            errorMessage = 'The file to upload was not found or is invalid.';
          } else if (error?.error?.title?.includes('not uploadable due to active events')) {
            errorMessage = 'Ticket layout cannot be updated due to active events.';
          }

          this.messageService.add({
            severity: 'error',
            summary: 'Upload Failed',
            detail: errorMessage
          });
        },
      });
    } else {
      this.messageService.add({
        severity: 'warn',
        summary: 'No File',
        detail: `No file found for ${key}.`,
      });
    }
  }

  deleteFile(key: string) {
    if (!this.layoutId) {
      this.messageService.add({
        severity: 'error',
        summary: 'Delete Failed',
        detail: 'Layout ID is not available.',
      });
      return;
    }

    const ticketLayoutType = this.ticketLayoutTypeMapping[key];
    this.ticketLayoutService.deleteFile(this.layoutId, ticketLayoutType).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Delete Successful',
          detail: `File deleted for ${key}.`,
        });
        this.updateUrl(key, null);
      },
      error: (error) => {
        console.error('Delete API Error:', error);

        let errorMessage = `Failed to delete file for ${key}.`;

        if (error?.error?.title?.includes('not found')) {
          errorMessage = 'The ticket layout could not be found. Please refresh the page and try again.';
        } else if (error?.error?.title?.includes('not deleteable due to active events')) {
          errorMessage = 'Ticket layout cannot be deleted due to active events.';
        }

        this.messageService.add({
          severity: 'error',
          summary: 'Delete Failed',
          detail: errorMessage
        });
      },
    });
  }
  updateUrl(key: string, fileUrl: any) {
    switch (key) {
      case 'userSingle':
        this.layoutDetails.singleSegmentUserTicketPreviewUrl = fileUrl;
        break;
      case 'userMultiple':
        this.layoutDetails.multipleSegmentUserTicketPreviewUrl = fileUrl;
        break;
      case 'partnerSingle':
        this.layoutDetails.singleSegmentPartnerTicketPreviewUrl = fileUrl;
        break;
      case 'partnerMultiple':
        this.layoutDetails.multipleSegmentPartnerTicketPreviewUrl = fileUrl;
        break;
      case 'complimentarySingle':
        this.layoutDetails.singleSegmentComplimentaryTicketPreviewUrl = fileUrl;
        break;
      case 'complimentaryMultiple':
        this.layoutDetails.multipleSegmentComplimentaryTicketPreviewUrl = fileUrl;
        break;
      case 'backside':
        this.backPageTicketUrl = fileUrl;
        break;
    }
  }

  submitForm() {
    if (this.ticketForm.valid) {
      // Validate ticketSize change during active events
      const ticketSizeChanged = this.layoutDetails?.ticketSize !== this.ticketForm.value.ticketSize;

      if (ticketSizeChanged && this.layoutDetails?.hasActiveEvents) {
        this.messageService.add({
          severity: 'error',
          summary: 'Update Restricted',
          detail: 'Cannot change ticket layout size during active event time.'
        });
        return;
      }

      const layoutData = {
        id: this.layoutId,
        ticketLayoutName: this.ticketForm.value.layoutName,
        programId: this.programId, //this.ticketForm.value.programId,
        venueId: this.venueId, //this.ticketForm.value.venueId,
        venueGalleryId: this.ticketForm.value.galleryId,
        //ticketType: this.ticketForm.value.ticketType,
        ticketSize: this.ticketForm.value.ticketSize,
        defaultText: this.ticketForm.value.defaultText,
        partnerSaleDefaultText: this.ticketForm.value.partnerSaleDefaultText,
      };
      this.ticketLayoutService.updateTicketLayout(this.layoutId, layoutData).subscribe({
        next: (response) => {
          this.fetchLayoutDetails();
          this.messageService.add({
            severity: 'success',
            summary: 'Update Successful',
            detail: 'Ticket layout updated successfully.',
          });
        },
        error: (error) => {
          console.error('API Error:', error); // Log the actual error for debugging

          let errorMessage = 'Failed to update ticket layout. Please try again.';

          if (error?.error?.title?.includes('not found')) {
            errorMessage = 'The ticket layout could not be found. Please refresh the page and try again.';
          } else if (error?.error?.title?.includes('active events') || error?.error?.title?.includes('event active time')) {
            errorMessage = 'Cannot update the ticket layout size during active event time.';
          } else if (error?.error?.title?.includes('data is null')) {
            errorMessage = 'Invalid ticket layout data. Please check all required fields.';
          } else if (error?.error?.title?.includes('exceeds maximum A4 size')) {
            errorMessage = 'The uploaded layout exceeds the maximum A4 size limit.';
          } else if (error?.error?.title?.includes('resolution')) {
            errorMessage = 'The PDF resolution does not meet minimum requirements for readability.';
          }

          this.messageService.add({
            severity: 'error',
            summary: 'Update Failed',
            detail: errorMessage
          });
        },
      });
    }
  }
  viewVenueDetails(programId: number, venueId: number) {
    this.router.navigate(['/program-management/configuration'], { queryParams: { programId, venueId } });
  }
}
