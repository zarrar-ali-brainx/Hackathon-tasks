import type { Message, MessageResponse } from './types';

export async function sendMessage<T = unknown>(message: Message): Promise<T> {
  return chrome.runtime.sendMessage(message) as Promise<T>;
}

export function onMessage(
  handler: (
    message: Message,
    sender: chrome.runtime.MessageSender,
  ) => Promise<MessageResponse | void> | MessageResponse | void,
): void {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const result = handler(message as Message, sender);
    if (result instanceof Promise) {
      result.then(sendResponse).catch((err: Error) => {
        sendResponse({ success: false, error: err.message });
      });
      return true;
    }
    if (result !== undefined) {
      sendResponse(result);
    }
    return false;
  });
}
