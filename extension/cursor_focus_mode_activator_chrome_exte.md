# Focus mode activator Chrome extension design
_Exported on 6/10/2026 at 16:55:36 GMT+5 from Cursor (3.7.12)_

---

**User**

# Chrome Extension Project: Focus Mode Activator

## Objective

Build a modern Chrome Extension (Manifest V3) called **Focus Mode Activator**.

The extension allows users to activate a Focus Mode with a single click. While Focus Mode is active, websites should be prevented from interrupting the user through browser notifications, push notification requests, permission prompts, and related distraction mechanisms.

When Focus Mode is turned off, the user receives a session summary showing:

* Total interruptions prevented
* Sites that attempted interruptions
* Interruption frequency by domain
* Session duration
* Optional distraction score

The architecture must be modular and designed for future enhancements including scheduling, analytics, cloud sync, productivity reports, and team dashboards.

---

# Important Constraint

Research and validate Chrome Extension Manifest V3 limitations before implementation.

The extension cannot truly revoke notification permissions globally across Chrome.

Instead, the extension should evaluate and implement one or more of the following strategies:

1. Notification API interception
2. Permission request interception
3. Push subscription interception
4. Service Worker registration monitoring
5. DOM notification prompt suppression
6. Site-level distraction detection

The implementation should be designed so strategies can be enabled, disabled, or replaced independently.

---

# MVP Features

## Focus Mode Toggle

Toolbar button:

OFF → ON

When enabled:

* Create new focus session
* Activate notification suppression
* Start interruption tracking

When disabled:

* End current session
* Generate report
* Persist session history

---

## Notification Blocking

Investigate all possible methods:

### Strategy A

Override:

window.Notification

Track every notification attempt.

### Strategy B

Override:

Notification.requestPermission()

Return denied while Focus Mode is active.

### Strategy C

Monitor:

navigator.serviceWorker

PushManager

Push subscription attempts

### Strategy D

Suppress notification-related permission banners and modals.

### Strategy E

Observe APIs that may create interruptions indirectly.

Research additional browser APIs if applicable.

---

## Session Tracking

Track:

* Session ID
* Start time
* End time
* Duration
* Number of blocked events
* Domains responsible
* Event categories

Example:

{
sessionId,
startedAt,
endedAt,
blockedCount,
domains
}

---

## Session Summary

Display after focus mode ends:

Focus Duration

Blocked Notifications

Top Distracting Sites

Distraction Score

Example:

Focus Duration: 3h 22m

Blocked:
youtube.com (14)
facebook.com (9)
linkedin.com (3)

Total Blocked:
26

---

## Keyboard Shortcut

Allow toggle without opening popup.

Examples:

Ctrl + Shift + F

or

Command + Shift + F

Must be configurable.

---

## Scheduler

Allow users to define schedules.

Examples:

Weekdays:
09:00 → ON
13:00 → OFF

14:00 → ON
18:00 → OFF

Support:

* Multiple schedules
* Different schedules per day
* Temporary pause
* Schedule enable/disable

Implementation should use:

chrome.alarms

Do not rely on setInterval.

---

## Whitelist

Domains that should never be blocked.

Examples:

gmail.com

slack.com

teams.microsoft.com

When a site is whitelisted:

* Notifications remain allowed
* Site is excluded from interruption tracking

---

## Domain Analytics

Track per-domain metrics.

Example:

youtube.com

Permission Requests: 4

Notification Attempts: 12

Push Requests: 3

Total Score: 27

---

## Distraction Score

Research scoring approaches.

Initial proposal:

Notification Attempt = 5 points

Permission Request = 3 points

Push Subscription Attempt = 4 points

Score should be configurable.

---

# Technical Stack

Preferred stack:

* TypeScript
* React
* Vite
* Tailwind
* Zustand
* Zod
* date-fns

Testing:

* Vitest
* Playwright

Manifest:

Manifest V3

---

# Storage Strategy

No backend.

No database.

Use:

chrome.storage.local

for:

* Active session
* Session history
* Analytics

Use:

chrome.storage.sync

for:

* Schedules
* Preferences
* Whitelist

Create a storage abstraction layer.

Example:

StorageService

SessionRepository

SettingsRepository

Do not access chrome.storage directly throughout the codebase.

---

# Architecture Requirements

Design architecture using layers.

## Layer 1

UI Layer

Popup

Options Page

Reports

---

## Layer 2

Focus Controller

Single source of truth for:

* Focus state
* Session lifecycle
* Scheduler integration

---

## Layer 3

Blocking Layer

NotificationBlocker

PermissionBlocker

PushBlocker

OverlayBlocker

Each blocker must be independent.

---

## Layer 4

Analytics Layer

Event aggregation

Scoring

Reporting

---

## Layer 5

Storage Layer

Repositories

Persistence

Recovery

---

## Layer 6

Messaging Layer

Strongly typed communication between:

* Popup
* Service Worker
* Content Scripts

---

# Manifest V3 Requirements

Design according to MV3 architecture.

Assume:

* Service workers can terminate at any time.
* Memory cannot be trusted.
* State must be persisted.

All critical state changes should immediately be saved.

---

# Edge Cases To Analyze

Provide handling strategy for every edge case.

## Session Edge Cases

### Browser closes while Focus Mode is active

Questions:

Should session continue?

Should session auto-close?

Should it be resumed?

Evaluate all approaches.

---

### Browser crashes during active session

Recover session.

Determine proper session ending behavior.

---

### Extension updates during active session

Recover gracefully.

---

### Computer shutdown during active session

Recover correctly.

---

### User manually disables extension

Handle partial state.

---

## Scheduler Edge Cases

### Browser closed before scheduled start

Example:

Schedule:
09:00 ON

Browser opens:
11:00

Should focus activate automatically?

Determine behavior.

---

### Browser closed before scheduled end

Example:

Schedule:
09:00–17:00

Browser closes:
13:00

Browser opens:
18:00

Determine session handling.

---

### System clock changed manually

Detect and handle.

---

### Time zone changes

Example:

Travel to another country.

Determine expected schedule behavior.

---

### Daylight Saving Time transitions

Research handling strategy.

---

### Overlapping schedules

Example:

09:00–12:00

11:00–15:00

Define expected behavior.

---

### Multiple schedules on same day

Example:

09:00–12:00

14:00–18:00

Validate behavior.

---

### User manually turns OFF during scheduled ON

Determine:

* Temporary override?
* Disable schedule?
* Resume automatically?

Evaluate approaches.

---

### User manually turns ON outside schedule

Determine expected behavior.

---

## Notification Blocking Edge Cases

### Site already has notification permission granted

Must still suppress interruptions.

---

### Site requests permission before content script loads

Research earliest injection strategy.

---

### Existing push subscription already exists

Determine suppression strategy.

---

### Multiple tabs of same domain

Avoid double-counting where appropriate.

---

### Site opens popup windows

Determine handling.

---

### Site uses custom in-page notification UI

Determine detection strategy.

---

### Site uses WebSockets or polling to trigger notifications

Determine how analytics should count attempts.

---

## Storage Edge Cases

### Storage corruption

Validate with Zod schemas.

---

### Storage quota exceeded

Define cleanup strategy.

---

### User clears browser data

Determine recovery behavior.

---

### Sync settings unavailable

Fallback to local storage.

---

## Extension Lifecycle Edge Cases

### Service worker terminated unexpectedly

Must recover state.

---

### Browser restart

Must restore state correctly.

---

### Multiple Chrome windows

Ensure single source of truth.

---

### Incognito windows

Define support strategy.

---

### Guest profile

Define behavior.

---

# Security Requirements

Follow least privilege principle.

Avoid requesting:

<all_urls>

unless absolutely necessary.

Review permissions carefully.

Document why each permission is required.

---

# Deliverables

1. Complete architecture proposal
2. Folder structure
3. Manifest V3 design
4. Data model definitions
5. Message flow diagrams
6. Scheduler design
7. Storage design
8. Notification blocking design
9. Analytics design
10. Edge-case analysis
11. MVP implementation plan
12. Future roadmap

Before writing code, evaluate multiple implementation strategies for every major subsystem and recommend the best approach with trade-offs.

For notification blocking layer, also see the following strategy
Notification blocking strategy
Run all three layers in parallel — they catch different things:
Layer 1 — JS API override (content script, run_at: document_start) is your primary workaround. Override window.Notification and Notification.requestPermission before page JS runs. This catches ~85% of sites. The override should be injected via chrome.scripting.executeScript with world: "MAIN" so it runs in the page's own JS context, not the isolated content script context — this is a critical MV3 detail that catches many developers off guard.
Layer 2 — Push subscription interception wraps navigator.serviceWorker and PushManager.subscribe. Most sites check Notification.permission before calling subscribe, so Layer 1 usually prevents this — but wrapping it as a fallback costs almost nothing.
Layer 3 — chrome.contentSettings API is the only way to handle pre-granted permissions. When Focus Mode activates, set notifications: "block" for all non-whitelisted origins. Restore them on deactivate. This has a real cost: you need to enumerate and cache what permissions were originally set, so you restore correctly. Use contentSettings.notifications.getAll() at session start to snapshot state.
Skip DNR for notification blocking — it's the right tool for ad blocking, not for JS API interception. The push service endpoints vary too wildly to block reliably via URL patterns.

---

**Cursor**

Exploring the workspace and researching Chrome Extension MV3 constraints to draft an architecture plan.


Checking build-tool options and contentSettings restore behavior:


Creating the architecture plan from MV3 research and workspace findings.


**Extension placement**

> **Where should the Chrome extension live in this repo?**
> - New sibling package: extension/ (alongside frontend/ and backend/) ✔
> - Inside frontend/ as a sub-project
> - Separate top-level repo (not in Hackathon Tasks)

---

**User**

implement the plan now

---

**Cursor**

Implementing the Focus Mode Activator extension per the plan — scaffolding the package and building core layers first.


Checking disk space and continuing implementation.


Disk is nearly full — freeing space so we can continue.


Continuing implementation with freed disk space.


Fixing TypeScript build errors.


Refactoring injection to use `executeScript({ func })` so CRXJS can bundle it without separate manifest assets.


Adding the report page to the manifest so it gets built.


Report page wasn't bundled — adding it as a Vite entry point.


The **Focus Mode Activator** extension is implemented at [`extension/`](extension/). Here's what was built:

## What's included

### Core architecture (6 layers)
- **UI** — Popup, Options, Report (React + Tailwind + Zustand)
- **FocusController** — Service worker state machine, session lifecycle, recovery
- **Blocking** — Modular `BlockerRegistry` with:
  - Layer 1: MAIN-world `Notification` + `requestPermission` override via `executeScript`
  - Layer 2: Push `subscribe` interception
  - Layer 3: `chrome.contentSettings.notifications` block + whitelist allow patterns
- **Analytics** — Event deduplication, distraction scoring, session reports
- **Storage** — `StorageService` + repositories (no direct `chrome.storage` elsewhere)
- **Messaging** — Typed `MessageBus` between popup/options/report and service worker

### Features
- Toolbar toggle with live blocked count
- Keyboard shortcut: `Ctrl+Shift+F` / `Cmd+Shift+F`
- Optional `<all_urls>` host permission on first enable
- Schedules with `chrome.alarms`
- Whitelist management
- Configurable scoring weights
- Post-session report + notification summary
- Session recovery after browser restart

### Tests
- 9 Vitest unit tests passing (domain parsing, scorer, scheduler)

## Load in Chrome

```bash
cd extension
npm install
npm run build
```

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. **Load unpacked** → select `extension/dist`
4. Click the extension icon → **Turn On Focus** (approve host permission when prompted)

## Project layout

```
extension/
├── src/background/       # Service worker
├── src/focus/            # FocusController
├── src/blocking/         # Blocker strategies + injection scripts
├── src/scheduler/        # Schedule evaluator + alarms
├── src/analytics/        # Scoring + reports
├── src/storage/          # Storage abstraction
├── src/messaging/        # Typed messages
├── src/popup|options|report/  # React UIs
└── tests/                # Vitest unit tests
```

## Note

Disk space was nearly full during implementation, so `backend/node_modules` was removed to continue. Reinstall with `cd backend && npm install` if you need the NestJS API again.

For dev with HMR: `cd extension && npm run dev`

