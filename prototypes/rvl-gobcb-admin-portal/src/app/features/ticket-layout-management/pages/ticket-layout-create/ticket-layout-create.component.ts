import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { TicketLayoutService } from '../../services/ticket-layout.service';
import { MessageService } from 'primeng/api';
import { Router } from '@angular/router';

@Component({
  selector: 'app-ticket-layout-create',
  templateUrl: './ticket-layout-create.component.html',
  styleUrls: ['./ticket-layout-create.component.scss']
})
export class TicketLayoutCreateComponent implements OnInit {
  ticketForm: FormGroup;
  programList: any[] = [];
  filteredVenues: any[] = [];
  filteredGalleries: any[] = [];
  ticketTypes = [
    'Partner Sale', 'Complimentary'
  ]

  constructor(
    private fb: FormBuilder,
    private readonly ticketLayoutService: TicketLayoutService,
    private readonly messageService: MessageService,
    private readonly router: Router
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
    this.fetchPrograms();
  }

  fetchPrograms(): void {
    this.ticketLayoutService.getProgram().subscribe({
      next: (response) => {
        this.programList = response;
      },
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: error?.error?.title || 'Failed to fetch programs.'
        })
        console.error('Error fetching programs:', error);
      }
    });
  }

  onProgramChange() {
    const selectedProgramId = this.ticketForm.value.programId;
    this.ticketLayoutService.getVenuesByProgramId(selectedProgramId).subscribe({
      next: (response) => {
        this.filteredVenues = response;
        this.filteredGalleries = [];
        this.ticketForm.patchValue({
          venueId: '',
          galleryId: '',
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
        this.filteredGalleries = response;
        this.ticketForm.patchValue({
          galleryId: '',
        });
      },
      error: (error) => {
        console.error('Error fetching galleries:', error);
      }
    });
  }

  submitForm() {
    if (this.ticketForm.valid) {
      const formData = {
        ticketLayoutName: this.ticketForm.value.layoutName,
        programId: this.ticketForm.value.programId,
        venueId: this.ticketForm.value.venueId,
        venueGalleryId: this.ticketForm.value.galleryId,
        ticketType: this.ticketForm.value.ticketType,
        defaultText: this.ticketForm.value.defaultText
      };

      this.ticketLayoutService.createTicketLayout(formData).subscribe({
        next: (response) => {
          const layoutId = response.id;
          if (layoutId) {
            this.messageService.add({
              severity: 'success',
              summary: 'Created',
              detail: 'Layout created successfully'
            });
            this.router.navigate(['/ticket-layout/details', layoutId]);
          } else {
            console.error('Invalid layoutId received:', layoutId);
            this.messageService.add({
              severity: 'error',
              summary: 'Creation Failed',
              detail: 'Invalid layout ID received.'
            });
          }
        },
        error: (error) => {
          console.error('Error creating ticket layout:', error);
          this.messageService.add({
            severity: 'error',
            summary: 'Creation Failed',
            detail: error?.error?.title || 'Failed to create ticket layout.'
          });
        }
      });
    }
  }
}

