import { Component } from '@angular/core';
import {Program} from '../../models/program.model';
import {ProgramManagementService} from '../../services/program-management.service';
import {ProgramsService} from '../../../program-settings/services/programs.service';
import {ConfirmationService, MenuItem, MessageService} from 'primeng/api';
import {FormBuilder} from '@angular/forms';
import {QueryModel} from '../../../../shared/models/query.model';
import { Subject, throttleTime } from 'rxjs';
import {ProgramService} from '../../../../core/services/program.service';

@Component({
  selector: 'app-program-list',
  standalone: false,
  templateUrl: './program-list.component.html',
  styleUrl: './program-list.component.scss'
})
export class ProgramListComponent {
  ProgramList: any = [];
  allPrograms: any[] = [];
  totalSize: number = 0;
  queryModel: QueryModel = new QueryModel(0, 10);
  searchValueChanged = new Subject<string>();
  first: number = 0;
  menuItems: MenuItem[] = [];
  currentProgram: any;

  constructor(
      private readonly programsService: ProgramsService,
      private readonly messageService: MessageService,
      private readonly fb: FormBuilder,
      private readonly confirmationService: ConfirmationService,
      private readonly programService: ProgramService
    ) {}
    ngOnInit(): void {
    this.searchValueChanged.pipe(throttleTime(300)).subscribe((searchValue) => {
      this.queryModel.search = searchValue?.trim();
      this.queryModel.pageOffset = 0;
      this.first = 0;
      this.applyFilterAndPaginate();
    });
      this.loadPrograms();
    }
  loadPrograms(): void {
    this.programsService.getAllPrograms().subscribe({
      next: (data) => {
        this.allPrograms = data.map((program: any) => {
          if (program.logo && !program.logo.startsWith('http')) {
            program.logo = '' + program.logo;
          }
          return program;
        });
        this.applyFilterAndPaginate();
      },
      error: (err) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load programs.',
        });
      },
    });
  }

  setCurrentProgram(program: any) {
    this.currentProgram = program;
  }

  getMenuItems(program: any) {
    this.menuItems = [
      {
        label: 'Delete',
        icon: 'pi pi-trash',
        command: () => this.deleteProgram(program),
      },
    ];
  }

  applyFilterAndPaginate() {
    let filtered = this.allPrograms;
    if (this.queryModel.search) {
      filtered = filtered.filter((program: any) =>
        program.name.toLowerCase().includes(this.queryModel.search.toLowerCase())
      );
    }
    filtered = filtered.sort((a: any, b: any) => b.id - a.id);
    this.totalSize = filtered.length;
    const start = this.queryModel.pageOffset * this.queryModel.pageSize;
    const end = start + this.queryModel.pageSize;
    this.ProgramList = filtered.slice(start, end);
  }

  loadData(event: any) {
    this.queryModel.pageOffset = Math.floor(event.first / event.rows);
    this.queryModel.pageSize = event.rows;
    this.first = event.first;
    this.applyFilterAndPaginate();
  }

  deleteProgram(program: any) {
    this.confirmationService.confirm({
      message: 'Are you sure you want to delete this program?',
      header: 'Delete Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-danger p-button-text',
      rejectButtonStyleClass: 'p-button-text',
      accept: () => {
        this.programsService.deleteProgram(program.id).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'info',
              summary: 'Confirmed',
              detail: 'Program deleted successfully.',
            });
            this.programService.notifyProgramsUpdated();
            this.loadPrograms();
          },
          error: (err) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Deletion Failed',
              detail: err?.error?.title || 'Failed to delete the program.',
            });
          }
        });
      },
      reject: () => {},
    });
  }

  onSearch() {
    this.searchValueChanged.next(this.queryModel.search);
  }

  onPageChange(event: any) {
    this.first = event.first;
    this.queryModel.pageSize = event.rows;
    this.loadData(event);
  }

}
