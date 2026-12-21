import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'


import logger from '@/utils/logger';

// Ensure React is available globally
// Expose React for devtools in iframe
window.React = React;

// O registro do Service Worker agora é gerenciado automaticamente pelo vite-plugin-pwa
// via injectRegister: 'auto' config.

const rootElement = document.getElementById("root");

if (!rootElement) {
  logger.error('Fatal Error: Root element not found');
} else {
  try {
    createRoot(rootElement).render(
      <App />
    );
    (window as any).__ZELOTE_BOOTED__ = true;
  } catch (error) {
    logger.error('Fatal Error: Failed to mount application', error);
  }
}