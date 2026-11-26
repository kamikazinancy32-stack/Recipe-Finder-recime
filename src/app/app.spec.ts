import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { APP_NAME } from './app.constants';

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('renders the brand and every main navigation link', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('.brand-name')?.textContent).toContain(APP_NAME);
    const links = Array.from(element.querySelectorAll('nav[aria-label="Main"] .label-long')).map((el) =>
      el.textContent?.trim(),
    );
    expect(links).toEqual(['Discover', 'Favorites', 'Meal Plan', 'Groceries', 'Settings']);
  });

  it('applies saved accessibility settings to the <html> element', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    expect(document.documentElement.dataset['textSize']).toBe('default');
    expect(document.documentElement.dataset['contrast']).toBe('normal');
  });
});
