import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../helpers/renderApp.jsx';

describe('existing application shell', () => {
  it('renders the EventHub heading with its accessible role', () => {
    renderApp();
    expect(screen.getByRole('heading', { level: 1, name: 'EventHub' })).toBeInTheDocument();
  });

  it('starts with a clean DOM and renders the application shell subtitle', () => {
    expect(screen.queryByRole('heading', { name: 'EventHub' })).not.toBeInTheDocument();
    renderApp();
    expect(screen.getByText('Live event ticketing & seat management')).toBeInTheDocument();
  });
});
