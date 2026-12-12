import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SummarySalesComponent } from './summary.component';

describe('SummaryComponent', () => {
  let component: SummarySalesComponent;
  let fixture: ComponentFixture<SummarySalesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SummarySalesComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SummarySalesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
