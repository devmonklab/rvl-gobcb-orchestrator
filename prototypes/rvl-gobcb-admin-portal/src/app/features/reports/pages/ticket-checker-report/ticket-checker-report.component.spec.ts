import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TicketCheckerReportComponent } from './ticket-checker-report.component';

describe('TicketCheckerReportComponent', () => {
  let component: TicketCheckerReportComponent;
  let fixture: ComponentFixture<TicketCheckerReportComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TicketCheckerReportComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TicketCheckerReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
