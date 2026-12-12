import { Component } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-content-editor',
  standalone: false,
  templateUrl: './content-editor.component.html',
  styleUrl: './content-editor.component.scss'
})
export class ContentEditorComponent {

  constructor(private router: Router) {}

  navigateToNotice(): void {
    this.router.navigate(['/content-editor/notice']);
  }

  navigateToTicketPricing(): void {
    this.router.navigate(['/content-editor/ticket-pricing']);
  }

  onTabChange(event: any): void {
  }
}
