import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EventWiseSalesComponent } from './event-wise-sales.component';

describe('EventWiseSalesComponent', () => {
  let component: EventWiseSalesComponent;
  let fixture: ComponentFixture<EventWiseSalesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventWiseSalesComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EventWiseSalesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
