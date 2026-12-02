// Login/auth is OFF unless VITE_AUTH_ENABLED=true.
// With it off: the app opens straight into the editor, auth pages redirect there,
// Sign in / Sign up buttons are hidden, and PDF import works anonymously.
// PDF export still works (useExportState skips recordDownload when user is null).
export const AUTH_ENABLED = import.meta.env.VITE_AUTH_ENABLED === 'true';
