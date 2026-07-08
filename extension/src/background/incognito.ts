import type { IncognitoInfoData } from '@/messaging/types';

/**
 * Chrome requires the user to manually flip "Allow in Incognito" for the extension at
 * chrome://extensions — this cannot be requested or granted programmatically, only surfaced.
 */
export async function getIncognitoInfo(): Promise<IncognitoInfoData> {
  const allowed = await chrome.extension.isAllowedIncognitoAccess();
  const windows = await chrome.windows.getAll();
  const incognitoWindowCount = windows.filter((w) => w.incognito).length;
  return { allowed, incognitoWindowCount };
}
