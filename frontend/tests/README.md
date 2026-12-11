# Frontend testing

- `unit/`: React component tests, including the existing application shell smoke checks.
- `integration/`: reserved for multi-component and HTTP integration tests in later phases.
- `helpers/renderApp.jsx`: reusable StrictMode rendering fixture.
- `setup.js`: React Testing Library DOM cleanup, jest-dom matchers and restoration of stubbed globals/environment after each test. Vitest also isolates test files and clears/restores mocks.

Run from `frontend/`, after installing dependencies:

```powershell
npm install
npm test
npm run test:watch
npm run test:coverage
```

Coverage measures actual application JavaScript and JSX in `src/` using the V8 provider. The text report appears in the terminal; HTML, LCOV and JSON summary reports are generated inside `coverage/`. No coverage threshold is claimed before genuine feature tests exist.
