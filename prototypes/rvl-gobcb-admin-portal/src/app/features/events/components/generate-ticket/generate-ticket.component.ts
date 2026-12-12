import { Component } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { EventService } from '../../services/event.service';
import { MessageService } from 'primeng/api';
import { FormControl, FormGroup, Validators } from '@angular/forms';

@Component({
  selector: 'app-generate-ticket',
  standalone: false,
  templateUrl: './generate-ticket.component.html',
  styleUrl: './generate-ticket.component.scss'
})
export class GenerateTicketComponent {
  eventId: any;
  eventData: any;
  reservationForm: FormGroup;
  galleryData: any;
  reservationList: any;
  eventStringId: string = '';

  constructor(
    private activatedRoute: ActivatedRoute,
    private readonly eventService: EventService,
    private readonly messageService: MessageService
  ) { 
    this.reservationForm = new FormGroup({
      numberOfSeats: new FormControl('', [Validators.required, Validators.min(1)]),
    });
  }

  ngOnInit() {
    this.eventId = this.activatedRoute?.snapshot?.params['id'];
    this.getEventById(this.eventId);
  }

  getEventById(eventId: number) {
    this.eventService.getEventById(eventId).subscribe({
      next: (res: any) => {
        this.eventData = res;
        this.eventStringId = res.eventId;
      },
      error: (err) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.title ?? 'Failed',
        });
      },
    });
  }

  
}
