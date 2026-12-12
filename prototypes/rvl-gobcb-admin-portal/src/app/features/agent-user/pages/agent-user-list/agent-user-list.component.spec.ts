import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AgentUserListComponent } from './agent-user-list.component';

describe('AgentUserListComponent', () => {
  let component: AgentUserListComponent;
  let fixture: ComponentFixture<AgentUserListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AgentUserListComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AgentUserListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
