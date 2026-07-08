import { defineManifest } from '@crxjs/vite-plugin';

export default defineManifest({
  manifest_version: 3,
  name: 'Tab Hoarder Cleanup Assistant',
  version: '0.1.0',
  description:
    'Scores idle and duplicate tabs, suggests a batch to close, and lets you undo. Never closes anything without your confirmation.',
  permissions: ['storage', 'alarms', 'tabs', 'notifications', 'downloads'],
  action: {
    default_popup: 'src/popup/index.html',
    default_title: 'Tab Hoarder Cleanup Assistant',
  },
  background: {
    service_worker: 'src/background/index.ts',
    type: 'module',
  },
  options_ui: {
    page: 'src/options/index.html',
    open_in_tab: true,
  },
  incognito: 'spanning',
});
