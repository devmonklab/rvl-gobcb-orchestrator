import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { QueryModel } from '../../../../shared/models/query.model';

@Component({
  selector: 'app-program-venues',
  standalone: false,
  templateUrl: './program-venues.component.html',
  styleUrl: './program-venues.component.scss'
})
export class ProgramVenuesComponent {
    venueForm!: FormGroup;
    editForm: boolean = false;
    venueList: any = [];
    queryModel: QueryModel = new QueryModel(0, 10);
    totalSize: number = 0;
    items: any[] = [];
    venueInfo: any;
    venueVisibleForm: boolean = false;
    imageUrl: string = '';
    selectedSize: number = 300;
    minHeight: number = 100;
    minWidth: number = 100;
    selectedImage: any;
    componentKey: number = 0;
    noImageAvailable: boolean = false;
    imageSelected: boolean = false;
  
    constructor(
      private readonly fb: FormBuilder,
      private readonly confirmationService: ConfirmationService,
      private readonly messageService: MessageService
    ) {
      this.venueForm = this.fb.group({
        id: [''],
        venueName: ['', Validators.required],
        location: ['', Validators.required]
      });
    }
  
    showDialog() {
      this.venueVisibleForm = true;
    }
  
    deleteVenue() {
      
    }
  
    viewVenueDetails() {
  
    }
  
    onImageSelected(file: File | null): void {
      this.selectedImage = file;
      this.noImageAvailable = false;
      this.imageSelected = file != null;
    }
  
    clearForm() {
      this.venueForm.reset();
      this.selectedImage = null; 
      this.imageUrl = ''; 
      this.componentKey++; 
      this.noImageAvailable = true; 
    }
  
    onSubmit() {
  
    } 

}
