import { get } from 'svelte/store';
import { afterEach, describe, expect, it } from 'vitest';
import { useAppNotificationStore } from '../../../client/src/stores/appToastStore';
import { appNotificationStore } from '../../../client/src/stores/appToastStoreCore';
import { toReadable } from './zustand-readable';

afterEach(() => appNotificationStore.getState().clearNotification());

describe('Phase notification store bridge', () => {
  it('shares state, synchronous updates and unsubscribe with the React bound store', () => {
    const readable = toReadable(appNotificationStore);
    const seen: (string | undefined)[] = [];
    const unsubscribe = readable.subscribe((state) => seen.push(state.notification?.title));
    const input = { title: 'From React', description: 'Same state' };
    const before = Date.now();
    useAppNotificationStore.getState().showNotification(input);
    expect(get(readable).notification).toEqual(input);
    expect(useAppNotificationStore.getState()).toBe(appNotificationStore.getState());
    expect(get(readable).expiresAt).toBeGreaterThanOrEqual(before + 5000);
    unsubscribe();
    appNotificationStore.getState().clearNotification();
    expect(seen).toEqual([undefined, 'From React']);
    expect(useAppNotificationStore.getState().notification).toBeNull();
  });

  it('reads current state after an idle interval and allows React subscriptions', () => {
    const readable = toReadable(appNotificationStore);
    const updates: (string | undefined)[] = [];
    const unsubscribe = useAppNotificationStore.subscribe((state) => updates.push(state.notification?.title));
    appNotificationStore.getState().showNotification({ title: 'From Svelte', description: '' });
    expect(get(readable).notification?.title).toBe('From Svelte');
    unsubscribe();
    appNotificationStore.getState().clearNotification();
    expect(updates).toEqual(['From Svelte']);
    expect(get(readable).notification).toBeNull();
  });
});
