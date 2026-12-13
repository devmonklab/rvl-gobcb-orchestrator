import { Component, OnInit } from '@angular/core';
import { QueryModel } from '../../../../shared/models/query.model';
import { AbstractControl, FormBuilder, FormControl, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ProgramsService } from '../../services/programs.service';
import { ProgramService } from '../../../../core/services/program.service';

@Component({
  selector: 'app-program',
  standalone: false,
  templateUrl: './program.component.html',
  styleUrl: './program.component.scss'
})
export class ProgramComponent implements OnInit{
  
  programForm!: FormGroup;
  editForm: boolean = false;
  ProgramList: any = [];
  queryModel: QueryModel = new QueryModel(0, 10);
  totalSize: number = 0;
  items: any[] = [];
  programInfo: any;
  programVisibleForm: boolean = false;
  imageUrl: string = '';
  selectedSize: number = 300;
  minHeight: number = 100;
  minWidth: number = 100;
  selectedImage: any;
  componentKey: number = 0;
  noImageAvailable: boolean = false;
  imageSelected: boolean = false;
  minDate: Date = new Date();
  minEndDate: Date = new Date();

  constructor(
    private readonly fb: FormBuilder,
    private readonly confirmationService: ConfirmationService,
    private readonly messageService: MessageService,
    private readonly programsService: ProgramsService,
    private readonly programService: ProgramService

  ) {
    this.programForm = this.fb.group({
      id: [''],
      name: ['', Validators.required],
      shortName: ['', Validators.required],
      startDateTime: ['', Validators.required],
      endDateTime: ['', [Validators.required,this.validateEndDate.bind(this)]],
    });
    this.programForm.get('startDateTime')?.valueChanges.subscribe((startDateTime) => {
      this.minEndDate = startDateTime ? new Date(startDateTime) : new Date;
      this.programForm.get('endDateTime')?.updateValueAndValidity();
    });
  }
  ngOnInit(): void {
    this.loadPrograms();
  }

  validateEndDate(control: FormControl): { [key: string]: boolean } | null {
    const startDateTime = this.programForm?.get('startDateTime')?.value;
    const endDateTime = control.value;
    if (startDateTime && endDateTime) {
      if (new Date(endDateTime) < new Date(startDateTime)) {
        return { endDateInvalid: true };
      }
    }
    return null;
  }

  loadPrograms(): void {
    this.programsService.getAllPrograms().subscribe({
      next: (data) => {
        this.ProgramList = data.map((program: any) => {
          if (!program.logo.startsWith('http')) {
            program.logo = '' + program.logo;
          }
          return program;
        });
        this.totalSize = data.length;
      },
      error: (err) => {
        console.error('Error fetching programs:', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load programs.',
        });
      },
    });
  }

  showDialog() {
    this.programVisibleForm = true;
  }

  deleteProgram(programId: number): void {
    if (programId === 1) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'This program cannot be deleted.',
      });
      return;
    }
    this.confirmationService.confirm({
      message: 'Are you sure you want to delete this program?',
      header: 'Delete Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: "p-button-danger p-button-text",
      rejectButtonStyleClass: "p-button-text p-button-text",
      acceptIcon: "none",
      rejectIcon: "none",
      accept: () => {
        this.programsService.deleteProgram(programId).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Program deleted successfully.',
            });
            this.loadPrograms();
            this.programService.notifyProgramsUpdated();
          },
          error: (err) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to delete program. Please try again.',
            });
          }
        });
      },
      reject: () => {
        this.messageService.add({
          severity: 'info',
          summary: 'Rejected',
          detail: 'You have rejected the deletion.',
        });
      }
    });
  }

  viewProgramDetails(program: any) {
    this.programForm.patchValue({
      id: program.id,
      name: program.name,
      shortName: program.shortName,
      startDateTime: new Date(program.startDateTime),
      endDateTime: new Date(program.endDateTime),
    });
    this.imageUrl = program.logo;
    this.programVisibleForm = true;
    this.editForm = true;
  }

  onImageSelected(file: File | null): void {
    this.selectedImage = file;
    this.noImageAvailable = false;
    this.imageSelected = file != null;
  }

  clearForm() {
    this.programForm.reset();
    this.selectedImage = null; 
    this.imageUrl = ''; 
    this.componentKey++; 
    this.noImageAvailable = true; 
  }

  onSubmit() {
    if (this.programForm.valid) {
      const formData = new FormData();

      const startDateTime = this.programForm.value.startDateTime
      ? new Date(this.programForm.value.startDateTime).toISOString(): '';
    const endDateTime = this.programForm.value.endDateTime
      ? new Date(this.programForm.value.endDateTime).toISOString(): '';
      formData.append('name', this.programForm.value.name);
      formData.append('shortName', this.programForm.value.shortName);
      // formData.append('startDateTime', this.programForm.value.startDateTime);
      // formData.append('endDateTime', this.programForm.value.endDateTime);
      if (startDateTime) formData.append('startDateTime', startDateTime);
      if (endDateTime) formData.append('endDateTime', endDateTime);
      
      if (this.selectedImage) {
        formData.append('logo', this.selectedImage, this.selectedImage.name); 
      } else {
        formData.append('logo', this.imageUrl);
      }
  
      if (this.editForm) {
        this.programsService.updateProgram(this.programForm.value.id, formData).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Program updated successfully!',
            });
            this.clearForm();
            this.loadPrograms();
            this.programService.notifyProgramsUpdated();
            this.programVisibleForm = false; 
          },
          error: () => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to update the program.',
            });
          },
        });
      } else {
        this.programsService.createProgram(formData).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Program created successfully!',
            });
            this.clearForm();
            this.loadPrograms();
            this.programService.notifyProgramsUpdated();
            this.programVisibleForm = false;
          },
          error: () => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to create the program.',
            });
          },
        });
      }
    } else {
      this.programForm.markAllAsTouched();
    }
  }
  
}
