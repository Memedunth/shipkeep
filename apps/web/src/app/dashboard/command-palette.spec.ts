import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { I18n } from '../ui/i18n';

import { CommandPalette, type PaletteEntry } from './command-palette';

describe('command palette', () => {
  it('matches the name or where it lives, and says when more may come', async () => {
    TestBed.configureTestingModule({ imports: [CommandPalette], providers: [provideRouter([])] });
    TestBed.inject(I18n).use('en');
    const fixture = TestBed.createComponent(CommandPalette);
    const entries: PaletteEntry[] = [
      { label: 'Overview', icon: 'layout-dashboard', link: ['/'] },
      { label: 'storefront', detail: 'Demo · production', raw: true, icon: 'box', link: ['/a'] },
      { label: 'worker', detail: 'Billing · staging', raw: true, icon: 'box', link: ['/b'] },
    ];
    fixture.componentRef.setInput('entries', entries);
    fixture.componentRef.setInput('searching', true);
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const input = element.querySelector('input') as HTMLInputElement;
    const type = (value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    const options = () =>
      [...element.querySelectorAll('[role=option]')].map((o) =>
        o.textContent.replace(/\s+/g, ' ').trim(),
      );
    type('staging');
    expect(options()).toEqual(['workerBilling · staging']);
    type('demo');
    expect(options()).toEqual(['storefrontDemo · production']);
    type('nothing like it');
    expect(element.textContent).toContain('Searching…');
  });

  it('scrolls the active option into view when navigating and wrapping with arrow keys', async () => {
    TestBed.configureTestingModule({ imports: [CommandPalette], providers: [provideRouter([])] });
    TestBed.inject(I18n).use('en');
    const fixture = TestBed.createComponent(CommandPalette);
    const entries: PaletteEntry[] = Array.from({ length: 20 }, (_, i) => ({
      label: `service-${String(i + 1)}`,
      raw: true,
      icon: 'box',
      link: [`/s/${String(i + 1)}`],
    }));
    fixture.componentRef.setInput('entries', entries);
    await fixture.whenStable();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const input = element.querySelector('input') as HTMLInputElement;
    input.focus();

    const scrollCalls: Array<{ id: string; arg: unknown }> = [];
    const options = [...element.querySelectorAll<HTMLElement>('[role=option]')];
    for (const option of options) {
      option.scrollIntoView = vi.fn((arg?: boolean | ScrollIntoViewOptions) => {
        scrollCalls.push({ id: option.id, arg });
      });
    }

    const press = (key: 'ArrowDown' | 'ArrowUp') => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
      fixture.detectChanges();
    };
    const selectedId = () =>
      element.querySelector<HTMLElement>('[role=option][aria-selected="true"]')?.id ?? null;

    // Wrap up from the first row to the last row.
    press('ArrowUp');
    expect(document.activeElement).toBe(input);
    expect(input.getAttribute('aria-activedescendant')).toBe('palette-19');
    expect(selectedId()).toBe('palette-19');
    expect(scrollCalls.at(-1)).toEqual({ id: 'palette-19', arg: { block: 'nearest' } });

    // Wrap down from the last row back to the first row.
    press('ArrowDown');
    expect(document.activeElement).toBe(input);
    expect(input.getAttribute('aria-activedescendant')).toBe('palette-0');
    expect(selectedId()).toBe('palette-0');
    expect(scrollCalls.at(-1)).toEqual({ id: 'palette-0', arg: { block: 'nearest' } });

    // Step down to the second row.
    press('ArrowDown');
    expect(document.activeElement).toBe(input);
    expect(input.getAttribute('aria-activedescendant')).toBe('palette-1');
    expect(selectedId()).toBe('palette-1');
    expect(scrollCalls.at(-1)).toEqual({ id: 'palette-1', arg: { block: 'nearest' } });

    // A pointer resting over the list fires mouseenter during scrolling without moving:
    // mouseenter must leave the selection alone, while mousemove selects that row.
    options[4].dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
    expect(selectedId()).toBe('palette-1');
    expect(input.getAttribute('aria-activedescendant')).toBe('palette-1');

    options[4].dispatchEvent(new MouseEvent('mousemove'));
    fixture.detectChanges();
    expect(selectedId()).toBe('palette-4');
    expect(input.getAttribute('aria-activedescendant')).toBe('palette-4');

    // Filter to zero matches: arrow keys do nothing.
    const countBeforeEmpty = scrollCalls.length;
    input.value = 'no-match-anywhere';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(input.getAttribute('aria-activedescendant')).toBeNull();
    expect(selectedId()).toBeNull();

    press('ArrowDown');
    press('ArrowUp');
    expect(document.activeElement).toBe(input);
    expect(input.getAttribute('aria-activedescendant')).toBeNull();
    expect(scrollCalls).toHaveLength(countBeforeEmpty);
  });
});
