import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BillingDiscrepancyComponent } from './billing-discrepancy.component';

describe('BillingDiscrepancyComponent', () => {
  let component: BillingDiscrepancyComponent;
  let fixture: ComponentFixture<BillingDiscrepancyComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BillingDiscrepancyComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(BillingDiscrepancyComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
