// Vite's entry point, referenced by path in index.html
// (`<script type="module" src="/src/main.tsx">`) — kept at src root rather
// than under presentation/ so that reference never has to change, same as
// vite-env.d.ts (an ambient global declaration, not owned by any one
// layer).
import React from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { router } from '@/presentation/routes';
import '@/presentation/styles/globals.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);
