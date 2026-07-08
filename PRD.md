# PRD: Tab Hoarder Cleanup Assistant

**Status:** Living document — source of truth for this feature. Any change in implementation must be reflected here.
**Owner:** zarrar.ali@brainxtech.com
**Platform:** Chrome extension, Manifest V3
**Location in repo:** `extension/`

**Implementation status:** Phases 1–7 (§11) are implemented — scoring engine, background tracking/reconciliation, undo system, popup UI, options page, incognito + last-window handling. Automated verification passing: `npx tsc --noEmit` (clean), `npm run test` (22/22), `npm run build` (clean production build). **Not yet done:** an interactive click-through in a real Chrome window. An automated attempt (via Playwright driving system Chrome) was blocked by a Chrome stable-channel restriction that disallows command-line-loaded unpacked extensions — this is a Chrome tooling limitation, not a code defect. Load `extension/dist` unpacked manually (`chrome://extensions` → Developer Mode → Load unpacked) and walk the manual test matrix in §11 before considering this feature done.

---

## 1. Problem

Tabs pile up because users can't tell which are safe to close (uncertainty) or simply don't get around to it (laziness). Over time this makes the browser slow and makes it hard to find any specific tab.

## 2. Solution

A browser extension that:
- Tracks open tabs and scores them for staleness, duplication, and irrelevance.
- Lets the user configure how long a tab must be idle before it's considered "stale."
- Periodically surfaces a batch of suggested tabs to close, each with a one-line reason.
- Never closes anything automatically — the user reviews, deselects, and confirms.
- Provides undo after any cleanup, reliably, even if the popup has been closed.

---

## 3. Users & Core Flow

1. User installs the extension and (optionally) tunes settings: idle threshold, grace period, undo duration, incognito access.
2. In the background, the extension continuously tracks when each tab was opened and last focused.
3. Periodically (and whenever the user opens the popup), it scores all open tabs and shows a badge count of suggested closures.
4. User clicks the extension icon → sees a review list of suggested tabs, grouped by window, each pre-selected with a one-line reason (e.g. "Idle 3d", "Duplicate of tab \"...\"").
5. User deselects anything they want to keep (or uses select-all/none), clicks "Clean Up."
6. If closing the selection would close an entire window (or the browser's only window), a warning modal requires explicit confirmation first.
7. Tabs close. An undo banner/notification/badge appears for 60 seconds. If the user clicks Undo, all closed tabs are restored exactly as they were (URL, position, pinned state).

---

## 4. Rules (Functional Requirements)

- **Suggest, never auto-close.** All closes require explicit user confirmation.
- **One-line reason per suggestion.** Every suggested tab shows why it was suggested (idle time and/or duplicate).
- **Undo after cleanup.** Available for a configurable window (default 60s, minimum 60s).
- **Hard exclusions — never suggested, regardless of score:**
  1. Pinned tabs.
  2. Tabs currently playing audio/video (`tab.audible`).
  3. The active/focused tab in each window.
  4. Tabs with a file download in progress (best-effort — see §8).
  5. Tabs younger than a configurable minimum age ("grace period," default 10 minutes) — brand-new tabs are never scored as stale and are excluded from duplicate grouping too.

## 5. Scoring Logic

Scoring is a pure, synchronous computation over the current tab list + our own tracked metadata + settings. No network calls, no async work in the hot path — this is what keeps scoring 40+ tabs instant.

### 5.1 Hard-exclude filter (applied before any scoring, in this order)
1. `pinned === true`
2. `audible === true`
3. `active === true` (per window)
4. Tab ID in the best-effort in-progress-downloads set
5. `now - firstSeenAt < minTabAgeMs` (grace period) — also removed from the duplicate-detection pool entirely

### 5.2 Idle score
Measured from **last time the tab was focused** (`lastActivatedAt`), not from when it was opened — a tab you actively use every day but that happens to be old shouldn't be flagged; a tab you haven't looked at in a week should be.

```
idleMs < idleThresholdMs   → score 0 (not stale yet)
idleMs >= idleThresholdMs  → score = 50 + 50 × min(1, (idleMs − idleThresholdMs) / idleThresholdMs)
                             (50 right at the threshold, saturating to 100 at 2× the threshold)
```

Tabs the extension "discovers" on startup with no known history (e.g. after a browser restart) are treated as freshly seen (`firstSeenAt = now`), so they never get wrongly flagged as ancient just because we lost track of their real age.

### 5.3 Duplicate detection
**Exact-match only** — deliberately conservative to avoid the false-positive case of "same base URL, different page/tab/scroll state":

```
normalizeUrl(url) = scheme + host + path + query string, with only the #fragment stripped
```

- `example.com/article?id=1#section2` and `example.com/article?id=1#section3` → **same page, different scroll position → correctly flagged as duplicates.**
- `example.com/search?q=cats` and `example.com/search?q=dogs` → **different content → correctly NOT flagged.**
- Invalid or non-http(s) URLs (e.g. `chrome://...`) are never grouped.

Within a duplicate group, the tab most recently focused is the "canonical" one and is never itself suggested for closing on duplicate grounds; every other tab in the group gets a duplicate score and a reason referencing the canonical tab.

### 5.4 Combined score & reason text
Idle score and duplicate score (flat bonus) combine, capped at 100. Reason strings join every applicable reason, e.g.:
> "Idle 3d · Duplicate of 2 other tabs"

### 5.5 Performance
One pass to join live tabs with tracked metadata, one pass to group duplicates, one sort — O(n log n). For the 40+ tab case this is sub-millisecond; no caching/memoization is needed for v1's scale.

---

## 6. Data Model

Tracked in `chrome.storage.local` (not `sync` — this is inherently a local-device, local-session concept), keys prefixed `thc:`.

**Tab record** (one per live tab, keyed by tab ID) — because Chrome does not expose when a tab was opened, we track it ourselves via our own event listeners and the `storage` permission:
```
{ tabId, windowId, url, title, pinned, audible, incognito,
  firstSeenAt,       // when we first observed this tab (our substitute for "tab opened at")
  lastActivatedAt,   // last time this tab was the focused/active tab
  ageUnknown }        // true if reconciled from a live scan with no onCreated event seen
```

**Settings:**
```
{ idleThresholdMs (default 3 days),
  minTabAgeMs (default 10 min, the grace period),
  undoWindowMs (default 60s, floor 60s — see §7),
  duplicateDetectionEnabled (default true),
  badgeEnabled (default true) }
```

**Undo snapshot** (at most one active at a time):
```
{ snapshotId, createdAt, expiresAt,
  closedTabs: [{ tabId, windowId, url, title, index, pinned, incognito }],
  closedWindowIds: [],   // windows that closed as a side effect of the batch
  notificationId }
```

---

## 7. Undo System

Undo must work **even if the popup is closed** — this is treated as a hard reliability requirement, not a nice-to-have.

1. **Before closing**, the extension snapshots every tab's URL, title, position, window, pinned state, and writes it to `chrome.storage.local` (not memory) — this is what survives a closed popup or a Manifest V3 service-worker eviction.
2. Tabs are closed via `chrome.tabs.remove`.
3. Undo is surfaced through **three independent channels**, so it's reachable regardless of what the user is doing:
   - A system notification (`chrome.notifications`) with an "Undo" button — works with the popup fully closed.
   - A toolbar badge on the extension icon.
   - A banner inside the popup, which re-reads undo state fresh every time the popup opens (not just a live push), so it reappears correctly even if it wasn't open at close time.
4. Undo expires after a configurable window, **default and floor 60 seconds** — floored because Chrome's `alarms` API (used for the expiry timer, since a `setTimeout` cannot survive a service-worker eviction) has its own minimum granularity.
5. Restoring re-creates each tab in its original window, in its original order. If the original window no longer exists (because closing it emptied it — see §8.1), a new window is created to hold the restored tabs.
6. **Browser-restart case:** if the user quits Chrome (or it's forced to quit) with an undo still pending, the snapshot is still in `chrome.storage.local` and can be offered again on next launch — but honestly: the 60-second wall clock keeps running while Chrome is closed, so in practice that window is often already expired by the time the user reopens the browser. This is why the pre-close warning (§8.1) is the real safety net for the last-window case, not the post-hoc restore.
7. v1 supports one pending undo at a time; starting a new cleanup while one is pending discards the older snapshot.

---

## 8. Edge Cases & How They're Handled

### 8.1 Last-window-closes
If the confirmed batch would leave a window with zero tabs, Chrome closes that window as a side effect — and if it's the browser's only window, this can exit Chrome entirely. Before any tabs are closed, the extension checks the impact of the selected batch and, if it would empty any window, shows a blocking warning ("This will also close Window 2" / "This will close your only open window, which will exit Chrome") that requires explicit acknowledgment. This check is enforced both in the UI and independently in the background handler, so it can't be bypassed by a stale client state.

### 8.2 Incognito windows
Included in v1. Chrome requires the user to separately and manually enable "Allow in Incognito" for the extension at `chrome://extensions` — this cannot be requested or granted programmatically. The extension detects whether it currently has that access and, if not, shows a clear notice with a deep link to the settings page, rather than silently ignoring incognito tabs. Once allowed, incognito tabs are labeled as such in the review list and otherwise participate normally in scoring, suggestions, closing, and undo.

### 8.3 Multiple windows
The suggestion list groups tabs by window ("Current Window," "Window 2," "Incognito Window," …) rather than showing a flat list, so it's always clear which window a suggested tab belongs to.

### 8.4 Duplicate false positives
Solved by the exact-match normalization rule in §5.3 — same URL and query, differing only by fragment/scroll position, is treated as one page; any difference in path or query is treated as a distinct page and never flagged.

### 8.5 Tabs mid-download / mid-upload
- **Downloads:** best-effort. Chrome's `downloads` API does not expose which tab a download belongs to, so the extension matches a download's `referrer`/`url` against currently open tab URLs. This is a heuristic, not a guarantee — documented as a known gap.
- **Uploads:** not detectable in v1. Reliable upload detection would require a content script observing page-level network activity, which needs broad host permissions (`<all_urls>`) — a permission cost judged too high for a hackathon v1 (see §8.7). Pinning a tab with an in-progress upload is the recommended workaround.

### 8.6 Tab age tracking
Chrome does not expose when a tab was created. The extension tracks this itself: on `chrome.tabs.onCreated` it records a timestamp in its own storage (the `storage` permission), updates it on `onActivated`/`onUpdated`, and removes it on `onRemoved`. Because a Manifest V3 service worker can be evicted and restarted at any time, the extension also reconciles its tracked list against a live `chrome.tabs.query({})` on every startup — any tab it doesn't recognize is treated as freshly seen (see §5.2) rather than guessed at, and any tracked tab that's gone is pruned.

### 8.7 Permission philosophy
The extension deliberately requests the minimum permission set needed for the rules in §4, and explicitly does **not** request a content-script/`<all_urls>` host permission in v1, because that would only serve the unsaved-form-input and upload-detection features, which are cut from v1 (see §13, §8.5). See §9 for the full justified list.

---

## 9. Permissions & Justification

```json
"permissions": ["storage", "alarms", "tabs", "notifications", "downloads"],
"incognito": "spanning"
```

| Permission | Why it's needed |
|---|---|
| `storage` | Persist tab metadata, settings, and the undo snapshot so state survives a closed popup or a restarted service worker. |
| `alarms` | Drive the periodic badge refresh and the undo-expiry timer — both must survive service-worker eviction, which a plain `setTimeout` cannot. |
| `tabs` | Read each tab's URL, title, pinned/audible/active state, and window for scoring; close tabs on confirm and recreate them on undo. |
| `notifications` | Show the "Undo" action-button notification, the primary way undo works when the popup is closed. |
| `downloads` | Best-effort detection of tabs with an in-progress download, per the never-suggest rule in §4. |
| `incognito: spanning` (manifest key) | Lets the shared background service worker see incognito tabs at all — the user must still separately grant "Allow in Incognito." |

No host permissions (e.g. `<all_urls>`) are requested in v1.

---

## 10. Non-Functional Requirements

- **Performance:** scoring 40+ tabs must feel instant. Achieved by pure-function, single-pass/single-sort scoring with no async work or network calls in the hot path.
- **Reliability/safety:** undo must work even if the popup is closed. Achieved by persisting the undo snapshot to `chrome.storage.local` and surfacing undo via `chrome.notifications` and the toolbar badge, independent of popup lifecycle (§7).
- **Usability:** the review flow should take seconds. Achieved via an opt-out model (suggestions pre-selected by default), per-window and global select-all/none, and a single confirm action.

---

## 11. Build Roadmap

1. **PRD + scaffold** — this document; remove stray leftover build artifacts; scaffold the Vite + CRXJS + React + TypeScript + Tailwind + Zustand + Zod + Vitest project with the manifest and permissions above.
2. **Tab tracking** — background listeners maintain the tab metadata map; reconciliation on every service-worker start.
3. **Scoring engine + tests** — pure functions per §5, fully unit tested.
4. **Popup UI (non-destructive)** — review list wired to real data; "Clean Up" stubbed (no real close yet) until undo exists.
5. **Undo system** — real close + snapshot/restore/expiry + notifications + badge + banner.
6. **Options page** — idle threshold, grace period, undo duration, duplicate-detection toggle, incognito status.
7. **Incognito + last-window hardening** — close-impact check and warning modal, incognito detection/notice, download-tracker wiring.
8. **Manual test matrix, polish, and syncing this PRD** with whatever changed during implementation.

### Manual test matrix
- 40+ real tabs open — popup renders with no perceptible lag.
- Pinned / audible / active tabs never appear as suggestions.
- A brand-new tab (within the grace period) never appears, even if it's a byte-identical duplicate of an old tab.
- True duplicate (URL identical except fragment) is flagged; near-duplicate (different query) is not.
- Multi-window suggestions are correctly grouped and labeled.
- Selecting every tab in a non-last window triggers the lighter warning; selecting everything everywhere triggers the "will exit Chrome" warning.
- Undo works via the system notification with the popup closed.
- Undo works via the popup banner after reopening the popup.
- Undo still works after manually restarting the service worker (`chrome://extensions` → "service worker" → terminate).
- Undo expires cleanly at 60 seconds with no leftover badge or notification.
- With "Allow in Incognito" off: notice shown, incognito tabs invisible everywhere. With it on: incognito tabs visible, labeled, and fully functional.
- A tab with an in-progress download is excluded until the download completes or is interrupted.

---

## 12. Known v1 Gaps

- No unsaved-form-input detection (would require a content script + `<all_urls>`). Workaround: pin the tab.
- No upload-in-progress detection, for the same reason.
- Download-in-progress detection is best-effort only (URL/referrer matching — Chrome's Downloads API has no tab ID).
- Undo after a full browser restart is best-effort — the wall-clock expiry keeps advancing while Chrome is closed.
- Only one undo snapshot is tracked at a time.

---

## 13. Non-Goals (v1)

- Does not auto-close tabs under any circumstance.
- Does not detect unsaved form input (would require a content script injected into every page — see §8.7).
- Does not reliably detect file uploads in progress (same reason).
- Does not sync tab-tracking state across devices (local-device concept only).
- Does not do fuzzy/near-duplicate matching — only exact-URL duplicates (see §5.3).
