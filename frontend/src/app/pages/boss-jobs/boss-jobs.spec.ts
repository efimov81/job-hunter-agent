import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BossJobs } from './boss-jobs';

describe('BossJobs', () => {
  let component: BossJobs;
  let fixture: ComponentFixture<BossJobs>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BossJobs],
    }).compileComponents();

    fixture = TestBed.createComponent(BossJobs);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
