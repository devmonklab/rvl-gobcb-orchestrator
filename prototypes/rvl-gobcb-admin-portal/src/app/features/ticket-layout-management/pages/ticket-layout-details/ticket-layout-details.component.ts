import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { TicketLayoutService } from '../../services/ticket-layout.service';
import { MessageService } from 'primeng/api';

@Component({
  selector: 'app-ticket-layout-details',
  templateUrl: './ticket-layout-details.component.html',
  styleUrls: ['./ticket-layout-details.component.scss']
})
export class TicketLayoutDetailsComponent implements OnInit {
  layoutId!: number;
  ticketForm: FormGroup;
  isPreviewVisible: boolean = false;
  currentPreviewUrl: string = '';
  layoutDetails: any;
  backPageTicketUrl: string | null = null;
  uploadedFiles: { [key: string]: File | null } = {
    userSingle: null,
    userMultiple: null,
    partnerSingle: null,
    partnerMultiple: null,
    complimentarySingle: null,
    complimentaryMultiple: null,
    backside: null
  };
  programList: any[] = [];
  venues: any[] = [];
  galleries: any[] = [];
  filteredVenues: { id: number; name: string; programId: number }[] = [];
  filteredGalleries: { id: number; name: string; venueId: number }[] = [];
  uploadedFileUrls: { [key: string]: string | null } = {
    userSingle: null,
    userMultiple: null,
    partnerSingle: null,
    partnerMultiple: null,
    complimentarySingle: null,
    complimentaryMultiple: null,
    backside: null
  };
  
  private ticketLayoutTypeMapping: { [key: string]: number } = {
    userSingle: 0,
    userMultiple: 1,
    partnerSingle: 2,
    partnerMultiple: 3,
    complimentarySingle: 4,
    complimentaryMultiple: 5,
    backside: 6
  };
  ticketTypes = ['Partner Sale', 'Complimentary'];

  constructor(
    private route: ActivatedRoute,
    private fb: FormBuilder,
    private ticketLayoutService: TicketLayoutService,
    private messageService: MessageService
  ) {
    this.ticketForm = this.fb.group({
      programId: ['', Validators.required],
      layoutName: ['', Validators.required],
      venueId: ['', Validators.required],
      galleryId: ['', Validators.required],
      ticketType: [''],
      defaultText: ['']
    });
  }

  ngOnInit(): void {
    this.layoutId = +this.route.snapshot.paramMap.get('id')!;
    this.fetchLayoutDetails();
    this.fetchPrograms();
  }

  fetchPrograms(): void {
    this.ticketLayoutService.getProgram().subscribe({
      next: (response) => {
        this.programList = response;
        if (this.ticketForm.value.programId) {
          this.onProgramChange();
        }
      },
      error: (error) => {
        console.error('Error fetching programs:', error);
      }
    });
  }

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
        this.ticketForm.patchValue({
          programId: this.layoutDetails.programId || null,
          layoutName: this.layoutDetails.ticketLayoutName || '',
          venueId: this.layoutDetails.venueId || null,
          galleryId: this.layoutDetails.venueGalleryId || null,
          ticketType: this.layoutDetails.ticketType || '',
          defaultText: this.layoutDetails.defaultText || ''
        });
        this.backPageTicketUrl = this.layoutDetails.backPageTicketUrl || null;
  
        this.ticketLayoutService.getVenuesByProgramId(this.layoutDetails.programId).subscribe({
          next: (venues) => {
            this.venues = venues || [];
            this.filteredVenues = this.venues;
            this.ticketForm.patchValue({
              venueId: this.layoutDetails.venueId || null
            });
  
            this.ticketLayoutService.getGalleriesByVenueId(this.layoutDetails.venueId).subscribe({
              next: (galleries) => {
                this.galleries = galleries || [];
                this.filteredGalleries = this.galleries;
                this.ticketForm.patchValue({
                  venueId: this.layoutDetails.venueId || null,
                  galleryId: this.layoutDetails.venueGalleryId || null
                });
              },
              error: (error) => {
                this.messageService.add({
                  severity: 'error',
                  summary: 'Error',
                  detail: error?.error?.title || 'Failed to fetch galleries.'
                })
              }
            });
          },
          error: (error) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: error?.error?.title || 'Failed to fetch venues.'
            })
          }
        });
      },
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: error?.error?.title || 'Failed to fetch layout details.'
        })
      }
    });
  }


  handleFileUpload(event: any, key: string, fileUploadRef?: any) {
    if (event.files && event.files.length > 0) {
      const file = event.files[0];
      this.uploadedFiles[key] = file;
      this.uploadedFileUrls[key] = URL.createObjectURL(file);
      this.uploadFile(key);
      if(fileUploadRef){
        fileUploadRef.clear();
      }
    } else {
      this.messageService.add({
        severity: 'warn',
        summary: 'Wrong File Type',
        detail: 'Only PDF format is allowed'
      });
    }
  }

  onProgramChange() {
    const selectedProgramId = this.ticketForm.value.programId;
    this.ticketLayoutService.getVenuesByProgramId(selectedProgramId).subscribe({
      next: (response) => {
        this.venues = response;
        this.filteredVenues = this.venues;
        this.filteredGalleries = [];
        this.ticketForm.patchValue({
          venueId: null,
          galleryId: null,
        });
      },
      error: (error) => {
        console.error('Error fetching venues:', error);
      }
    });
  }

  onVenueChange() {
    const selectedVenueId = this.ticketForm.value.venueId;
    this.ticketLayoutService.getGalleriesByVenueId(selectedVenueId).subscribe({
      next: (response) => {
        this.galleries = response;
        this.filteredGalleries = this.galleries;
        this.ticketForm.patchValue({
          galleryId: null,
        });
      },
      error: (error) => {
        console.error('Error fetching galleries:', error);
      }
    });
  }

  uploadFile(key: string) {
    if (!this.layoutId) {
      this.messageService.add({
        severity: 'error',
        summary: 'Upload Failed',
        detail: 'Layout ID is not available.'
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
            detail: `File uploaded for ${key}.`
          });
          const fileUrl = URL.createObjectURL(file);
          this.updateUrl(key, fileUrl);
          this.fetchLayoutDetails();
        },
        error: (error) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Upload Failed',
            detail: `Failed to upload file for ${key}.`
          });
        }
      });
    } else {
      this.messageService.add({
        severity: 'warn',
        summary: 'No File',
        detail: `No file found for ${key}.`
      });
    }
  }

  deleteFile(key: string) {
    if (!this.layoutId) {
      this.messageService.add({
        severity: 'error',
        summary: 'Delete Failed',
        detail: 'Layout ID is not available.'
      });
      return;
    }
  
    const ticketLayoutType = this.ticketLayoutTypeMapping[key];
    this.ticketLayoutService.deleteFile(this.layoutId, ticketLayoutType).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Delete Successful',
          detail: `File deleted for ${key}.`
        });
        //this.layoutDetails[`${key}TicketPreviewUrl`] = null;
        // Clear the preview URL and update the UI
        this.updateUrl(key, null);
      },
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Delete Failed',
          detail: `Failed to delete file for ${key}.`
        });
      }
    });
  }
  updateUrl(key: string, fileUrl: any){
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
      const layoutData = {
        id: this.layoutId,
        ticketLayoutName: this.ticketForm.value.layoutName,
        programId: this.ticketForm.value.programId,
        venueId: this.ticketForm.value.venueId,
        venueGalleryId: this.ticketForm.value.galleryId,
        ticketType: this.ticketForm.value.ticketType,
        defaultText: this.ticketForm.value.defaultText
      };
      this.ticketLayoutService.updateTicketLayout(this.layoutId, layoutData).subscribe({
        next: (response) => {
          this.messageService.add({
            severity: 'success',
            summary: 'Update Successful',
            detail: 'Ticket layout updated successfully.'
          });
        },
        error: (error) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Update Failed',
            detail: error?.error?.title || 'Failed to update ticket layout.'
          });
        }
      });
    }
  }
}