# Focus Mode Activator

Chrome Extension (Manifest V3) that blocks notification distractions during focus sessions and tracks interruption attempts.

## Features

- One-click focus mode toggle (toolbar popup)
- Keyboard shortcut: `Ctrl+Shift+F` / `Cmd+Shift+F` (configurable in `chrome://extensions/shortcuts`)
- Three-layer notification blocking:
  - MAIN-world `Notification` API override
  - Push subscription interception
  - `chrome.contentSettings` for pre-granted permissions
- Session tracking with distraction score
- Post-session summary report
- Schedules via `chrome.alarms`
- Domain whitelist
- Configurable scoring weights

## Development

```bash
cd extension
npm install
npm run dev      # Vite dev server with HMR
npm run build    # Production build → dist/
npm test         # Vitest unit tests
```

## Load in Chrome

1. Run `npm run build`
2. Open `chrome://extensions`
3. Enable **Developer mode**
4. Click **Load unpacked** and select the `extension/dist` folder
5. On first focus enable, approve `<all_urls>` host permission when prompted

## Architecture

```
UI (popup, options, report)
  → MessageBus
    → FocusController (service worker)
      → BlockerRegistry (script injection + contentSettings)
      → SchedulerService (chrome.alarms)
      → SessionRepository / SettingsRepository
```

## Project structure

- `src/background/` — Service worker entry
- `src/focus/` — FocusController and session lifecycle
- `src/blocking/` — Independent blocker strategies
- `src/scheduler/` — Schedule evaluation and alarms
- `src/analytics/` — Event tracking, scoring, reports
- `src/storage/` — Storage abstraction and repositories
- `src/messaging/` — Typed message protocol
- `src/popup|options|report/` — React UI surfaces
