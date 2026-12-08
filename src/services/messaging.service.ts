import { getToken, onMessage } from 'firebase/messaging';
import { fcmVapidKey, getMessagingSafe } from '@/config/firebase';

export async function requestFcmPushToken(): Promise<{
  token: string | null;
  status: 'granted' | 'denied' | 'unsupported' | 'unconfigured';
  message: string;
}> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      token: null,
      status: 'unsupported',
      message: 'Browser notifications are not supported in this environment.',
    };
  }

  if (!fcmVapidKey || fcmVapidKey.startsWith('your-')) {
    return {
      token: null,
      status: 'unconfigured',
      message:
        'VITE_FIREBASE_VAPID_KEY is not configured. In-app notifications remain active.',
    };
  }

  const messaging = await getMessagingSafe();
  if (!messaging) {
    return {
      token: null,
      status: 'unsupported',
      message: 'Firebase Cloud Messaging is unavailable in this browser context.',
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return {
      token: null,
      status: 'denied',
      message: 'Notification permission was declined. In-app alerts remain active.',
    };
  }

  const registration = await navigator.serviceWorker.register(
    '/firebase-messaging-sw.js',
  );
  const token = await getToken(messaging, {
    vapidKey: fcmVapidKey,
    serviceWorkerRegistration: registration,
  });

  return {
    token,
    status: 'granted',
    message: 'Push alerts enabled via Firebase Cloud Messaging.',
  };
}

export async function subscribeForegroundMessages(
  onNotify: (payload: { title: string; body: string }) => void,
): Promise<() => void> {
  const messaging = await getMessagingSafe();
  if (!messaging) return () => {};

  return onMessage(messaging, (payload) => {
    onNotify({
      title: payload.notification?.title || 'TRACEGRID Alert',
      body: payload.notification?.body || 'New recovery update received.',
    });
  });
}
