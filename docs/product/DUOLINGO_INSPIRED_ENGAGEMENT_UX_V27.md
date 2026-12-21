> **حالة النقل (2026-12-21):** نُقلت هذه الوثيقة من PR #1 إلى فرع `integration/pr1-semantic-review` لقيمتها الدائمة. مواصفة تحفيز مؤجلة بقرار Salah حتى إثبات غرف جامعة وهران 2؛ قواعد الصدق فيها ملزمة عند البناء. هي تصميم/تحذير مرجعي، لا وصف لما هو منفّذ حاليًا.

# 7Salah Scholar — Learning Engagement UX Specification (V27)

**Status:** Approved product direction; design specification only  
**Target branch:** `upgrade/v27-progressive-experience`  
**Date:** 2026-12-18

## Product direction

Adopt a friendly, motivating, Duolingo-inspired learning experience without copying Duolingo's branding, characters, artwork, wording, or proprietary interface. Preserve 7Salah Scholar's official academic identity: deep navy and gold as the primary brand colors, with restrained blue accents, clear typography, accessible contrast, and a mobile-first layout.

The experience should feel encouraging and polished, not childish or game-dominated.

## Experience principles

1. **Learning first:** rewards reflect meaningful academic activity, not merely opening the app or tapping buttons.
2. **Positive motivation:** celebrate progress; avoid shame, punitive streak-loss messaging, manipulative urgency, or competitive pressure.
3. **Student control:** reminders are optional and configurable; progress and privacy settings are understandable.
4. **Accessible by default:** support Arabic RTL and English LTR, readable type, reduced motion, screen readers, and color-independent status indicators.
5. **Reliable persistence:** streaks, points, badges, and challenge progress must be server-authoritative and tied to the authenticated account. Do not use localStorage as the source of truth.
6. **Cost-aware:** do not introduce paid APIs, paid assets, or paid infrastructure as a requirement.

## Proposed student-facing components

### 1. Daily learning streak
- Show consecutive qualifying learning days and a simple seven-day activity row.
- A qualifying day must be defined by meaningful activity (for example, completing a lesson, finishing a study task, or submitting a practice set).
- Use the student's local calendar day for display while storing canonical timestamps in UTC.
- Define grace, timezone-change, and missed-day behavior before implementation.
- Do not promise a streak shield or recovery reward unless the feature is implemented and its rules are explicit.

### 2. Learning path and progress
- Present clear stages for a course, skill, or study plan.
- Show completed, current, and locked/upcoming stages distinctly.
- Progress percentages must be calculated from completed learning objectives, not time spent in the app.
- Allow students to resume the next recommended activity.

### 3. Points and achievement badges
- Award points only for verifiable learning actions.
- Keep an auditable server-side record of point-awarding events and prevent duplicate rewards on retries.
- Badge criteria must be visible before the student attempts the achievement.
- Avoid leaderboards by default; if introduced later, make participation optional and protect student privacy.

### 4. Short academic challenges
- Offer manageable daily or weekly challenges connected to study goals.
- Explain the task, expected effort, deadline, and reward clearly.
- Never make a challenge depend on paid access or excessive daily engagement.
- Provide an accessible completion state and a way to resume unfinished work.

### 5. Encouraging feedback
- Use concise, respectful messages tied to actual progress.
- Celebrate effort and completion without implying failure or personal inadequacy when a student misses a day.
- Support Arabic and English localization.

### 6. Optional reminders
- Off by default until the student opts in.
- Let students choose whether and when to receive reminders.
- Respect quiet hours and provide a clear disable control.
- Do not send reminders based on sensitive inferred behavior.

## Visual direction

- Primary: deep navy and gold, consistent with the established 7Salah Scholar identity.
- Secondary: restrained cyan/blue for actions and progress; green only for success states; neutral gray for inactive states.
- Use friendly original icons and illustrations, not copied Duolingo characters or assets.
- Prefer compact progress cards, clear hierarchy, generous spacing, and large mobile touch targets.
- Keep motion subtle and provide reduced-motion support.
- Maintain a professional academic tone across dashboards, profile, library, community, and study tools.

## Data and security requirements before implementation

- Define a server-side event model for qualifying learning activity, points, badges, and challenge completion.
- Enforce authentication and authorization on all write operations.
- Add idempotency to reward issuance to prevent duplicate points or badges.
- Validate event origin; clients must not be able to award themselves arbitrary points.
- Define retention, account deletion, and export behavior for engagement data.
- Add rate limits and abuse monitoring.
- Keep private student activity private; never expose individual study histories in public rankings.
- Test timezone boundaries, duplicate requests, concurrent completions, account deletion, and authorization failures.

## Suggested delivery sequence

1. UX inventory and responsive design review of the existing dashboard/profile.
2. Implement visual components with mock data only.
3. Agree and document qualifying activity and reward rules.
4. Design and review the database model and server-side event flow.
5. Add isolated automated tests for idempotency, timezone boundaries, authorization, and deletion.
6. Pilot one low-risk learning activity behind a feature flag.
7. Verify accessibility, mobile behavior, and analytics before expanding.

## Scope and release gates

This document records the approved product direction. It does not authorize database migrations, production data changes, paid services, deployment, or merging into `main`. Any such work requires separate review and explicit approval after tests pass.
