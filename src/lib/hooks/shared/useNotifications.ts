'use client';

import { useCallback, useSyncExternalStore } from 'react';

import { getPersistentData, persistData } from '@utils';

export type NotificationPreferences = { isOn: boolean; hasQuietHours: boolean; quietFrom: string; quietTo: string };

const STORAGE_KEY = 'usuals-notifications';

const DEFAULT_PREFERENCES: NotificationPreferences = {
  isOn: false,
  hasQuietHours: true,
  quietFrom: '22:00',
  quietTo: '08:00',
};

/** Whether `now` falls between two clock times, which may lie on either side of midnight. */
export function isQuiet({ hasQuietHours, quietFrom, quietTo }: NotificationPreferences, now: Date): boolean {
  if (!hasQuietHours || quietFrom === quietTo) return false;
  const time = `${`${now.getHours()}`.padStart(2, '0')}:${`${now.getMinutes()}`.padStart(2, '0')}`;
  return quietFrom < quietTo ? time >= quietFrom && time < quietTo : time >= quietFrom || time < quietTo;
}

let current: NotificationPreferences | undefined;
const listeners = new Set<() => void>();
const read = (): NotificationPreferences =>
  (current ??= { ...DEFAULT_PREFERENCES, ...getPersistentData<Partial<NotificationPreferences>>(STORAGE_KEY) });
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const setPreferences = (next: NotificationPreferences) => {
  current = next;
  persistData(STORAGE_KEY, next);
  for (const listener of listeners) listener();
};

/** This device's browser notifications: the choice is kept here, because the permission is this browser's too. */
export const useNotifications = () => {
  const preferences = useSyncExternalStore(subscribe, read, () => DEFAULT_PREFERENCES);
  const isSupported = 'Notification' in window;

  const show = useCallback(
    (title: string, body: string, onOpen: () => void) => {
      if (!isSupported || !preferences.isOn || Notification.permission !== 'granted') return;
      if (!document.hidden || isQuiet(preferences, new Date())) return;
      const notification = new Notification(title, { body, icon: '/icon-192.png' });
      notification.onclick = () => {
        window.focus();
        onOpen();
        notification.close();
      };
    },
    [isSupported, preferences],
  );

  return { preferences, setPreferences, isSupported, show };
};
