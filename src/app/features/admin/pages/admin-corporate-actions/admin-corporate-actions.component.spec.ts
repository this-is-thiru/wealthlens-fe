import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { AdminCorporateActionsComponent } from './admin-corporate-actions.component';

describe('AdminCorporateActionsComponent', () => {
  let fixture: ComponentFixture<AdminCorporateActionsComponent>;
  let component: AdminCorporateActionsComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminCorporateActionsComponent, HttpClientTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(AdminCorporateActionsComponent, {
        set: {
          imports: [],
          schemas: [NO_ERRORS_SCHEMA],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(AdminCorporateActionsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('defaults to the Registered Actions tab and switches to Add Corporate Action and Staged Review Queue', () => {
    expect(component.activeTab()).toBe('list');
    component.onTabChange('add');
    expect(component.activeTab()).toBe('add');
    component.onTabChange('staged');
    expect(component.activeTab()).toBe('staged');
  });

  it('ignores unknown tab values', () => {
    component.onTabChange('unknown');
    expect(component.activeTab()).toBe('list');
  });

  it('switches back to list when an action is added', () => {
    component.onTabChange('add');
    component.onActionAdded();
    expect(component.activeTab()).toBe('list');
  });
});
