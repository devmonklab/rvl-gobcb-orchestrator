import { Observable } from "rxjs";

export interface CanComponentDeactivate {
    hasUnsavedChanges(): boolean;
    confirmDiscardChanges(): Observable<boolean> | Promise<boolean> | boolean;
  }