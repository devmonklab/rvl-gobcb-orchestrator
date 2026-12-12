import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TicketLayoutListComponent } from './ticket-layout-list.component';

describe('TicketLayoutListComponent', () => {
  let component: TicketLayoutListComponent;
  let fixture: ComponentFixture<TicketLayoutListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TicketLayoutListComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TicketLayoutListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
