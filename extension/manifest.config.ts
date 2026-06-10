import { defineManifest } from '@crxjs/vite-plugin';

export default defineManifest({
  manifest_version: 3,
  name: 'Focus Mode Activator',
  version: '0.1.0',
  description:
    'Block distractions and track interruption attempts during focus sessions.',
  permissions: [
    'storage',
    'alarms',
    'scripting',
    'contentSettings',
    'tabs',
    'notifications',
  ],
  optional_host_permissions: ['<all_urls>'],
  action: {
    default_popup: 'src/popup/index.html',
    default_title: 'Focus Mode Activator',
  },
  background: {
    service_worker: 'src/background/index.ts',
    type: 'module',
  },
  commands: {
    'toggle-focus': {
      suggested_key: {
        default: 'Ctrl+Shift+F',
        mac: 'Command+Shift+F',
      },
      description: 'Toggle Focus Mode',
    },
  },
  options_ui: {
    page: 'src/options/index.html',
    open_in_tab: true,
  },
  incognito: 'spanning',
  web_accessible_resources: [
    {
      resources: ['src/report/index.html'],
      matches: ['<all_urls>'],
    },
  ],
});
