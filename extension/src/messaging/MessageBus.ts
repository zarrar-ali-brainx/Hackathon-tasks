import type { Message, MessageResponse } from './types';

export async function sendMessage<T = unknown>(message: Message): Promise<MessageResponse<T>> {
  return chrome.runtime.sendMessage(message) as Promise<MessageResponse<T>>;
}

/** Fire-and-forget broadcast; safe to call with no listener attached (e.g. popup closed). */
export function broadcast(message: Message): void {
  chrome.runtime.sendMessage(message).catch(() => {
    // No receiver (popup/options closed) — expected, not an error.
  });
}

export function onMessage(
  handler: (message: Message, sender: chrome.runtime.MessageSender) => Promise<MessageResponse> | MessageResponse,
): void {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const result = handler(message as Message, sender);
    if (result instanceof Promise) {
      result
        .then(sendResponse)
        .catch((err: Error) => sendResponse({ success: false, error: err.message }));
      return true;
    }
    sendResponse(result);
    return false;
  });
}
