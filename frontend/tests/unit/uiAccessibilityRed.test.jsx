import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import BookingCard from '../../src/components/BookingCard.jsx';
import EventCard from '../../src/components/EventCard.jsx';
import ModalDialog from '../../src/components/ui/ModalDialog.jsx';
import QuantitySelector from '../../src/components/ui/QuantitySelector.jsx';
import { renderApp } from '../helpers/renderApp.jsx';

describe('Phase 23 RED: Accessibility, touch-target, and contrast unit contracts', () => {
  it('renders an accessible Skip to main content link pointing to #main-content', () => {
    window.localStorage.clear();
    window.history.replaceState({}, '', '/login');
    vi.stubGlobal('fetch', vi.fn());

    renderApp();

    const skipLink = screen.getByRole('link', { name: /skip to main content/i });
    expect(skipLink).toHaveAttribute('href', '#main-content');
    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'main-content');
    expect(main).toHaveAttribute('tabindex', '-1');
  });

  it('traps Tab and Shift+Tab focus strictly inside ModalDialog', () => {
    const onClose = vi.fn();
    render(
      <div>
        <button type="button">Outside before</button>
        <ModalDialog titleId="trap-title" onClose={onClose}>
          <h3 id="trap-title">Dialog</h3>
          <button type="button">First action</button>
          <button type="button">Last action</button>
        </ModalDialog>
        <button type="button">Outside after</button>
      </div>,
    );

    const first = screen.getByRole('button', { name: /first action/i });
    const last = screen.getByRole('button', { name: /last action/i });

    last.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(first).toHaveFocus();

    first.focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();
  });

  it('uses >=44px touch sizing on QuantitySelector and accessible high-contrast labels on EventCard and BookingCard', () => {
    render(
      <div>
        <QuantitySelector
          id="qty"
          label="Ticket quantity"
          value="2"
          numericValue={2}
          max={5}
          disabled={false}
          hasError={false}
          errorId="qty-err"
          onChange={() => {}}
          onAdjust={() => {}}
        />
        <EventCard
          event={{
            id: 1,
            event_code: 'CONTRAST-1',
            name: 'Contrast Jazz',
            venue: 'Studio',
            category: 'Music',
            date_time: '2027-09-01T19:00:00Z',
            ticket_price: '40.00',
            available_seats: 10,
          }}
        />
        <BookingCard
          booking={{
            id: 1,
            tickets: 1,
            total_price: '40.00',
            booked_at: '2027-01-01T10:00:00Z',
            status: 'confirmed',
            event: {
              name: 'Contrast Jazz',
              venue: 'Studio',
              date_time: '2027-09-01T19:00:00Z',
            },
          }}
        />
      </div>,
    );

    expect(screen.getByRole('button', { name: /increase count/i })).toHaveClass('h-11', 'w-11');
    expect(screen.getByRole('button', { name: /decrease count/i })).toHaveClass('h-11', 'w-11');
    expect(screen.getByText(/ticket price/i)).not.toHaveClass('text-slate-400');
    expect(screen.getByText(/original total/i)).not.toHaveClass('text-slate-400');
  });

  it('keeps Tab trapped with empty/outside focus, blocks Escape while busy, and ignores unrelated keys', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <ModalDialog titleId="empty-title" isBusy onClose={onClose}>
        <h3 id="empty-title">No buttons</h3>
      </ModalDialog>,
    );

    const tabOnEmpty = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    document.dispatchEvent(tabOnEmpty);
    expect(tabOnEmpty.defaultPrevented).toBe(true);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();

    rerender(
      <div>
        <button type="button">Outside trigger</button>
        <ModalDialog titleId="trap-outside" onClose={onClose}>
          <h3 id="trap-outside">Outside Recovery</h3>
          <button type="button">First inner</button>
          <button type="button">Last inner</button>
        </ModalDialog>
      </div>,
    );

    const outside = screen.getByRole('button', { name: /outside trigger/i });
    const firstInner = screen.getByRole('button', { name: /first inner/i });
    const lastInner = screen.getByRole('button', { name: /last inner/i });

    outside.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(firstInner).toHaveFocus();

    outside.focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(lastInner).toHaveFocus();

    fireEvent.keyDown(document, { key: 'ArrowDown' });
    expect(lastInner).toHaveFocus();
  });
});
