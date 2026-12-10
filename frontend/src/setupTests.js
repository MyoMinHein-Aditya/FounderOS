import '@testing-library/jest-dom';
import React from 'react';

// Vitest compiles JSX with the classic runtime here (vite.config.js sets no jsx runtime
// for it), so components that do not import React need the global.
globalThis.React = React;
