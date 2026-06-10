export function installIsolatedBridge(): void {
  if ((window as unknown as { __fmaBridge?: boolean }).__fmaBridge) return;
  (window as unknown as { __fmaBridge: boolean }).__fmaBridge = true;

  const CHANNEL = 'fma-blocked-event';

  window.addEventListener('message', (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.type !== CHANNEL) return;

    chrome.runtime.sendMessage({
      type: 'BLOCKED_EVENT',
      payload: {
        domain: '',
        tabId: -1,
        category: data.category,
        timestamp: new Date().toISOString(),
        url: data.url,
        metadata: data.detail,
      },
    });
  });
}
