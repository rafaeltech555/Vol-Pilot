import { defineManifest } from '@crxjs/vite-plugin'

export default defineManifest({
  manifest_version: 3,
  name: 'Vol-Pilot',
  version: '1.0.1',
  description: '跨網站每站記憶音量控制＋廣告自動靜音',
  permissions: ['storage'],
  background: { service_worker: 'src/background/background.ts', type: 'module' },
  content_scripts: [
    {
      matches: ['<all_urls>'],
      js: ['src/content/content.ts'],
      run_at: 'document_start',
    },
  ],
  action: { default_popup: 'src/popup/popup.html' },
  commands: {
    'volume-up': {
      suggested_key: { default: 'Alt+Shift+Up' },
      description: '音量 +10%',
    },
    'volume-down': {
      suggested_key: { default: 'Alt+Shift+Down' },
      description: '音量 -10%',
    },
    'mute-toggle': {
      suggested_key: { default: 'Alt+Shift+M' },
      description: '切換靜音',
    },
  },
})
