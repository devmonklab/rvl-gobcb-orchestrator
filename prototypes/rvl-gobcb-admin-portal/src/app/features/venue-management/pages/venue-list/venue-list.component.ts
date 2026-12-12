import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { VenueManagementService } from '../../services/venue-management.service';
import { ConfirmationService, MenuItem, MessageService } from 'primeng/api';
import { QueryModel } from '../../../../shared/models/query.model';

@Component({
  selector: 'app-venue-list',
  standalone: false,
  templateUrl: './venue-list.component.html',
  styleUrl: './venue-list.component.scss'
})
export class VenueListComponent implements OnInit {
  queryModel: QueryModel = new QueryModel(0, 10);
  totalSize: number = 10;
  venues: any[] = [];
  items: MenuItem[] = [];
  currentVenue: any;

  constructor(
    private readonly router: Router,
    private readonly venueManagementService: VenueManagementService,
    private readonly messageService : MessageService,
    private readonly confirmationService: ConfirmationService
  ){}

  ngOnInit(): void {
    this.getVenueList();
  }

  onCreateNewVenue() {
    this.router.navigate(['/venue-management/create-venue']);
  }

 viewLayoutDetails(venue: any): void {
    if (venue.type === 'Exhibition Hall') {
      this.router.navigate(['/venue-management/exhibition-layout', venue.id]);
    } else if (venue.type === 'Stadium') {
      this.router.navigate(['/venue-management/gallery-details', venue.id]);
    }
  }

  setCurrentVenue(venue: any): void {
    this.currentVenue = venue;
  }

  getMenuItems(venue: any): void {
    if (!venue || !venue.id) {
      this.messageService.add({
        severity: 'error',
        summary: 'ID Missing',
        detail: 'Venue Id undefined'
      });
      return;
    }

    this.items = [
      {
        label: 'Update Venue',
        icon: 'pi pi-file-edit',
        command: () => this.updateVenue(venue)
       },
    ];
  }

  updateVenue(venue: any): void {
    if (venue.type === 2) {
      this.router.navigate(['/venue-management/exhibition-layout', venue.id]);
    } else if (venue.type === 'Stadium') {
      this.router.navigate(['/venue-management/update-venue', venue.id]);
    }
  }

  getVenueList(): void {
    this.venueManagementService.getVenues().subscribe({
      next: (response)=>{
        this.venues = response.items;
        this.totalSize = response.totalCount;
      }
    })
  }

}
