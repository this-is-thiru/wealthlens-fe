import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { HeaderComponent } from './header.component';
import { UserRole } from '@core/enums';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: {} } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('formats only backend-aligned SUPER_USER and USER roles', () => {
    expect(component.formatRoleName(UserRole.SUPER_USER)).toBe('Super User');
    expect(component.formatRoleName(UserRole.USER)).toBe('User');
    expect(component.getRoleTone(UserRole.SUPER_USER)).toBe('accent');
    expect(component.getRoleTone(UserRole.USER)).toBe('neutral');
  });
});
