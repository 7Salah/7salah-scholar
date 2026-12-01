# 7SALAH Scholar — UI Redesign Patch

This patch changes presentation and navigation only.

## Updated
- Added a desktop sidebar navigation that mirrors the existing app tabs.
- Kept the original bottom tab bar for mobile layouts.
- Added a responsive desktop content layout and refreshed the navy/gold palette.
- Preserved existing routes, rendering functions, Supabase integration, authentication scripts, data, and API calls.

## Safety boundaries
- No database schema or SQL migrations were changed or executed.
- No Supabase settings, secrets, auth flows, API endpoints, or server code were changed.
- No existing feature implementation was removed.
- `npm run build` was intentionally not run.

## Validation performed
- `node --check app.js`
- HTML parser check on `index.html`
- CSS/markup presence checks for the new sidebar and responsive layout

This is a first UI pass focused on the shell, desktop navigation, and responsive layout. The inner page components remain functionally unchanged and can be refined page-by-page after visual review.
