import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EventRevenueComponent } from './event-revenue.component';

describe('RevenueByEventComponent', () => {
  let component: EventRevenueComponent;
  let fixture: ComponentFixture<EventRevenueComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventRevenueComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EventRevenueComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
