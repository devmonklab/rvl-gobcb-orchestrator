import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { QueryModel } from '../../../../shared/models/query.model';

@Component({
  selector: 'app-program-teams',
  standalone: false,
  templateUrl: './program-teams.component.html',
  styleUrl: './program-teams.component.scss'
})
export class ProgramTeamsComponent {
  teamForm!: FormGroup;
  editForm: boolean = false;
  teamList: any = [];
  queryModel: QueryModel = new QueryModel(0, 10);
  totalSize: number = 0;
  items: any[] = [];
  teamInfo: any;
  teamVisibleForm: boolean = false;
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
    this.teamForm = this.fb.group({
      id: [''],
      teamName: ['', Validators.required],
      shortName: ['', Validators.required]
    });
  }

  showDialog() {
    this.teamVisibleForm = true;
  }

  deleteTeam() {
    
  }

  viewTeamDetails() {

  }

  onImageSelected(file: File | null): void {
    this.selectedImage = file;
    this.noImageAvailable = false;
    this.imageSelected = file != null;

  }

  clearForm() {
    this.teamForm.reset();
    this.selectedImage = null; 
    this.imageUrl = ''; 
    this.componentKey++; 
    this.noImageAvailable = true; 
  }

  onSubmit() {

  }

}
