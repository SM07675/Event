import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import EventFilterBar from '../../src/components/EventFilterBar.jsx';
import AuthForm from '../../src/components/AuthForm.jsx';
import { INITIAL_EVENT_FILTERS } from '../../src/utils/eventFilters.js';

it('allows mobile users to collapse filters without losing their search', () => {
  const onSubmit = vi.fn();
  render(<EventFilterBar filters={{ ...INITIAL_EVENT_FILTERS, venue: 'Studio' }} onSubmit={onSubmit} />);
  const toggle = screen.getByRole('button', { name: /event filters/i });
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(document.getElementById(toggle.getAttribute('aria-controls'))).toContainElement(screen.getByLabelText('Venue'));
  fireEvent.click(toggle);
  expect(screen.getByLabelText('Venue')).toHaveValue('Studio');
  expect(onSubmit).not.toHaveBeenCalled();
});

it('connects password requirements to the registration input for screen readers', () => {
  render(<AuthForm mode="register" />);
  expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(/12 to 128 characters/);
});
