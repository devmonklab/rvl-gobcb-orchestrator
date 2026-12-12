import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { QueryModel } from '../../../../shared/models/query.model';
import { ConfirmationService, MessageService } from 'primeng/api';

@Component({
  selector: 'app-program-venue-mapping',
  standalone: false,
  templateUrl: './program-venue-mapping.component.html',
  styleUrl: './program-venue-mapping.component.scss'
})
export class ProgramVenueMappingComponent {

    venueMappingForm!: FormGroup;
    editForm: boolean = false;
    venueMappingList: any = [];
    queryModel: QueryModel = new QueryModel(0, 10);
    totalSize: number = 0;
    items: any[] = [];
    venueMappingInfo: any;
    venueMappingVisibleForm: boolean = false;
    venueOptions= [
      { label: 'Venue A', value: 'venueA' },
      { label: 'Venue B', value: 'venueB' },
      { label: 'Venue C', value: 'venueC' }
    ];
    programOptions = [
      { label: 'Program A', value: 'programA' },
      { label: 'Program B', value: 'programB' },
      { label: 'Program C', value: 'programC' }
    ];
  
    constructor(
      private readonly fb: FormBuilder,
      private readonly confirmationService: ConfirmationService,
      private readonly messageService: MessageService
    ) {
      this.venueMappingForm = this.fb.group({
        id: [''],
        venueName: ['', Validators.required],
        program: ['', Validators.required]
      });
    }
  
    showDialog() {
      this.venueMappingVisibleForm = true;
    }
  
    deleteVenueMapping() {
      
    }
  
    viewVenuMappingDetails() {
  
    }
  
  
    clearForm() {
      this.venueMappingForm.reset();
    }
  
    onSubmit() {
  
    }
  
}
