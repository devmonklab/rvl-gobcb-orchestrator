import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GalleryReservationComponent } from './gallery-reservation.component';

describe('GalleryUpdateComponent', () => {
  let component: GalleryReservationComponent;
  let fixture: ComponentFixture<GalleryReservationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GalleryReservationComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GalleryReservationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
