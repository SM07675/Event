import { StrictMode } from 'react';
import { render } from '@testing-library/react';
import App from '../../src/App.jsx';

export function renderApp() {
  return render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
