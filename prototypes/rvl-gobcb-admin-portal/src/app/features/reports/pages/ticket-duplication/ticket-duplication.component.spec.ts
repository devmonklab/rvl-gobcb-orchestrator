import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TicketDuplicationComponent } from './ticket-duplication.component';

describe('TicketDuplicationComponent', () => {
  let component: TicketDuplicationComponent;
  let fixture: ComponentFixture<TicketDuplicationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TicketDuplicationComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TicketDuplicationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
