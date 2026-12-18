# V27 Existing UI Reuse Audit — 2026-12-18

**Branch:** `upgrade/v27-progressive-experience`  
**Scope:** Source-level frontend inspection only  
**Status:** Initial audit; no application code changed

## Executive finding

7Salah Scholar already has a substantial React application shell and several learning-engagement foundations. The Duolingo-inspired experience should be integrated into the existing app, not rebuilt as a separate application.

## Existing architecture to preserve

- `src/main.tsx` mounts `ResearchApp` inside the existing error boundary.
- `src/research/components/ResearchApp.tsx` owns the app-level navigation, authentication state, lazy-loaded tabs, language/theme state, and route handling.
- `src/tabs/HomeTab.tsx` is the existing student home/dashboard and already contains the hero, academic search entry point, quick actions, study overview, recent research, community preview, and study-room preview.
- `src/profile/ProfilePage.tsx` already renders profile achievements and profile statistics.
- `src/index.css` already defines the navy/gold design tokens, light/dark themes, responsive behavior, focus styles, and reduced-motion support.
- The app already supports Arabic, English, and French language modes.

## Existing engagement foundations

- `src/lib/scholarIntegrity.ts` defines XP activity types, per-activity point values and daily caps, a daily XP ceiling, UTC day keys, server contribution XP computation, and a client-side XP summary/award helper.
- `HomeTab` currently reads local study deck summaries from `localStorage`.
- `ProfilePage` already imports and displays the client XP summary and computes achievements.
- The current client XP tracker stores `7s_game` in localStorage. It is therefore not suitable as the authoritative source for cross-device, tamper-resistant points, streaks, or reward issuance.
- Server contribution XP computation exists for selected community activities, but this inspection does not establish a complete server-authoritative learning-event ledger for all study activities.

## Recommended integration points

1. **Home dashboard:** extend the existing `HomeTab` with a compact daily progress card and a clear “continue learning” action. Do not replace the existing research search, quick actions, community, or room previews.
2. **Profile:** extend the existing achievements area with earned badges and learning milestones, reusing current profile components and localization patterns.
3. **Learning activity completion:** emit qualifying events from actual study actions (lesson completion, quiz completion, spaced-repetition review, or a completed study task). Do not award points for merely opening a page.
4. **Server persistence:** before treating XP/streaks as official, design a server-authoritative, authenticated, idempotent event/reward ledger. The local `7s_game` state may remain a display cache or legacy compatibility source during a carefully planned transition, but not the authority.
5. **Localization/accessibility:** preserve RTL/LTR support, theme tokens, keyboard focus, readable mobile sizing, and reduced-motion behavior.

## Recommended first implementation slice

Build only the visual daily-progress card in the existing HomeTab using clearly labelled demo/read-only data, behind a feature flag if appropriate. Reuse current styles and do not create a new database schema in this slice. Then review the UI and data contract before implementing real streak or reward writes.

## Not verified in this audit

- No runtime/browser visual test was performed.
- No build, TypeScript, or automated test was run as part of this source inspection.
- No production database, user data, authentication settings, or deployment was accessed or changed.
- The exact current HomeTab render placement and all downstream learning-completion event call sites require further targeted inspection before editing.

## Release boundary

This audit authorizes no schema migration, production write, deployment, merge to `main`, or paid service. Keep all subsequent work on `upgrade/v27-progressive-experience` until separately reviewed and approved.
