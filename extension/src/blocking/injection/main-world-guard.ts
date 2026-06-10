export function installFocusGuard(): void {
  if ((window as unknown as { __fmaGuard?: boolean }).__fmaGuard) return;
  (window as unknown as { __fmaGuard: boolean }).__fmaGuard = true;

  const CHANNEL = 'fma-blocked-event';

  function emit(category: string, detail?: Record<string, unknown>) {
    window.postMessage({ type: CHANNEL, category, detail, url: location.href }, '*');
  }

  const NativeNotification = window.Notification;

  if (typeof NativeNotification === 'function') {
    const NotificationProxy = function NotificationProxy(
      this: Notification,
      title: string,
    ) {
      emit('notification', { title });
      return Object.create(NativeNotification.prototype);
    } as unknown as typeof Notification;

    NotificationProxy.prototype = NativeNotification.prototype;
    NotificationProxy.requestPermission = async () => {
      emit('permission');
      return 'denied' as NotificationPermission;
    };

    Object.defineProperty(NotificationProxy, 'permission', {
      get: () => 'denied' as NotificationPermission,
      configurable: true,
    });

    Object.defineProperty(window, 'Notification', {
      value: NotificationProxy,
      configurable: true,
      writable: true,
    });
  }

  const swContainer = navigator.serviceWorker;
  if (swContainer) {
    const originalRegister = swContainer.register.bind(swContainer);
    swContainer.register = async (...args: Parameters<ServiceWorkerContainer['register']>) => {
      const registration = await originalRegister(...args);
      const pushManager = registration.pushManager;
      if (pushManager?.subscribe) {
        pushManager.subscribe = async () => {
          emit('push');
          throw new DOMException('Push blocked by Focus Mode', 'NotAllowedError');
        };
      }
      return registration;
    };
  }
}
