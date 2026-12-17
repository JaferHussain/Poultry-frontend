# Poultry ERP UI

React 19 + TypeScript + Vite + Tailwind CSS 4, with shadcn/ui components. See `../README.md` for the architecture.

- `npm run dev`: development server on 5173 (proxies `/api` to the API on 5180)
- `npm run build`: type-check and production build into `dist/`
- `npm run preview`: serve the production build on 4173
- `npm run typecheck`: TypeScript only

## Structure

```
src/
  main.tsx                         entry point
  app/App.tsx                      routes, backend layout, page-data loading (/api/__pages) and page titles
  app/globals.css                  Tailwind setup, theme colours (light/dark), glass and animation utilities
  app/(auth)/…/client.tsx          login, signup, forgot password
  app/(backend)/…/client.tsx       one screen per menu item (sales, purchases, ledger, settings, …)
  components/                      header, sidebar, dashboard, dialogs, print header and print styles
  components/forms/                create/edit forms (sale, purchase, expense, payment, transfers, …)
  components/ui/                   shadcn/ui building blocks (button, dialog, select, table, …)
  contexts/                        business mode (B2B / B2C / OFFAL) and company settings
  hooks/use-url-filters.ts         filters and paging stored in the URL
  lib/                             navigation, business modes, permissions, formatting, Excel/PDF export
```

Business modes can be configured at build time with `VITE_ALL_BUSINESS_MODES`, `VITE_ACTIVE_BUSINESS_MODES`,
`VITE_DEFAULT_BUSINESS_MODE` and `VITE_BUSINESS_MODES` (defaults match the original: B2B, B2C and OFFAL, default B2B).
