import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class ProgramSelectionService {

  private selectedProgramIdSubject = new BehaviorSubject<string>('');
  selectedProgramId$ = this.selectedProgramIdSubject.asObservable();

  setSelectedProgramId(id: string) {
    this.selectedProgramIdSubject.next(id);
  }
}
