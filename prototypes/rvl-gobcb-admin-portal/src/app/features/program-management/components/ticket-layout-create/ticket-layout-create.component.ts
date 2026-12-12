import { Component } from '@angular/core';
import {FormBuilder, FormGroup, Validators, AbstractControl, ValidationErrors} from '@angular/forms';
import {TicketLayoutService} from '../../services/ticket-layout.service';
import {MessageService} from 'primeng/api';
import {ActivatedRoute, Router} from '@angular/router';
import {Program} from '../../models/program.model';
import {ProgramManagementService} from '../../services/program-management.service';

@Component({
  selector: 'app-ticket-layout-create',
  templateUrl: './ticket-layout-create.component.html',
  styleUrl: './ticket-layout-create.component.scss'
})
export class TicketLayoutCreateComponent {
  ticketForm: FormGroup;
    programList: any[] = [];
    filteredVenues: any[] = [];
    filteredGalleries: any[] = [];
    ticketSize = [
      { id: 'A4', name: 'A4' },
      { id: 'Vertical', name: 'Vertical' },
      { id: 'Horizontal', name: 'Horizontal' }
    ];
    programId: number = 0;
    venueId: number = 0;
    programData!: Program;

    constructor(
      private fb: FormBuilder,
      private readonly ticketLayoutService: TicketLayoutService,
      private readonly messageService: MessageService,
      private readonly router: Router,
      private readonly route: ActivatedRoute,
      private readonly programManagementService: ProgramManagementService
    ) {
      this.ticketForm = this.fb.group({
        //programId: ['', Validators.required],
        layoutName: ['', [Validators.required, this.noWhitespaceValidator]],
        //venueId: ['', Validators.required],
        galleryId: ['', Validators.required],
        ticketSize: ['A4', Validators.required],
        defaultText: [''],
        partnerSaleDefaultText: [''],
      });

    }

    noWhitespaceValidator(control: AbstractControl): ValidationErrors | null {
      const isWhitespace = (control.value || '').trim().length === 0;
      return !isWhitespace ? null : { whitespace: true };
    }

    ngOnInit(): void {
      //this.fetchPrograms();
      this.route.queryParams.subscribe(params => {
        this.programId = +params['programId'];
        this.venueId = +params['venueId'];
      });
      if(this.venueId > 0) {
        this.fetchGallery(this.venueId);
      }
      if(this.programId > 0) {
        this.fetchProgram(this.programId);
      }
    }
    fetchProgram(programId: any) {
      this.programManagementService.getProgramById(programId).subscribe((res: Program) => {
        this.programData = res;
      });
    }
    fetchGallery(venueId: any) {
      this.ticketLayoutService.getGalleriesByProgramAndVenueId(this.programId,venueId).subscribe({
        next: (response) => {
          this.filteredGalleries = response.map((gallery: any) => ({
          id: gallery.venueGallery.id,
          name: gallery.venueGallery.name
          }));
          this.ticketForm.patchValue({
            galleryId: '',
          });
        },
        error: (error) => {
          console.error('Error fetching galleries:', error);
        }
      });
    }
    // fetchPrograms(): void {
    //   this.ticketLayoutService.getProgram().subscribe({
    //     next: (response) => {
    //       this.programList = response;
    //     },
    //     error: (error) => {
    //       this.messageService.add({
    //         severity: 'error',
    //         summary: 'Error',
    //         detail: error?.error?.title || 'Failed to fetch programs.'
    //       })
    //       console.error('Error fetching programs:', error);
    //     }
    //   });
    // }

    // onProgramChange() {
    //   const selectedProgramId = this.ticketForm.value.programId;
    //   this.ticketLayoutService.getVenuesByProgramId(selectedProgramId).subscribe({
    //     next: (response) => {
    //       this.filteredVenues = response;
    //       this.filteredGalleries = [];
    //       this.ticketForm.patchValue({
    //         venueId: '',
    //         galleryId: '',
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
    //       this.filteredGalleries = response;
    //       this.ticketForm.patchValue({
    //         galleryId: '',
    //       });
    //     },
    //     error: (error) => {
    //       console.error('Error fetching galleries:', error);
    //     }
    //   });
    // }

    submitForm() {
      if (this.ticketForm.valid) {
        const formData = {
          ticketLayoutName: this.ticketForm.value.layoutName,
          programId: this.programId,//this.ticketForm.value.programId,
          venueId: this.venueId,//this.ticketForm.value.venueId,
          venueGalleryId: this.ticketForm.value.galleryId,
          ticketSize: this.ticketForm.value.ticketSize,
          defaultText: this.ticketForm.value.defaultText,
          partnerSaleDefaultText: this.ticketForm.value.partnerSaleDefaultText,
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
              this.router.navigate(['/program-management/layoutDetails', layoutId]);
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
    viewVenueDetails(programId: number, venueId: number) {
      this.router.navigate(['/program-management/configuration'], { queryParams: { programId, venueId } });
    }
}
