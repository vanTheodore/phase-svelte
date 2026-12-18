<script lang="ts">
  import { appNotificationStore } from '../../../../client/src/stores/appToastStoreCore';
  import i18n from '../../../../client/src/i18n/core';
  import { toReadable } from '../zustand-readable';

  const notifications = toReadable(appNotificationStore);
  let language = $state(i18n.language);
  $effect(() => {
    const changed = (value: string) => { language = value; };
    i18n.on('languageChanged', changed);
    return () => { i18n.off('languageChanged', changed); };
  });
  let closeLabel = $derived.by(() => { language; return i18n.t('actions.close', { ns: 'common' }); });
  $effect(() => {
    const { notification, expiresAt } = $notifications;
    if (!notification) return;
    const id = setTimeout(() => appNotificationStore.getState().clearNotification(), Math.max(0, expiresAt - Date.now()));
    return () => clearTimeout(id);
  });
</script>

{#if $notifications.notification}
  {@const notification = $notifications.notification}
  <div role="status" aria-live="polite" aria-atomic="true"
    class:top-4={!notification.anchor} class:right-4={!notification.anchor}
    class="fixed z-[200] w-[min(100vw-2rem,22rem)] overflow-hidden rounded-xl border border-white/10 bg-[#0b1020]/96 shadow-[0_16px_48px_rgba(0,0,0,0.45)] backdrop-blur-md"
    style:left={notification.anchor ? `${notification.anchor.x}px` : undefined}
    style:top={notification.anchor ? `${notification.anchor.y}px` : undefined}
    style:transform={notification.anchor ? `translate(-50%, ${notification.anchor.placement === 'above' ? '-100%' : '0'})` : undefined}>
    <div class="border-l-4 border-amber-400/80 px-4 py-3">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0 flex-1">
          <p class="text-sm font-semibold text-white">{notification.title}</p>
          <p class="mt-1 text-sm leading-snug text-slate-400">{notification.description}</p>
        </div>
        <button type="button" onclick={() => appNotificationStore.getState().clearNotification()} aria-label={closeLabel}
          class="shrink-0 text-lg leading-none text-slate-500 transition-colors hover:text-slate-300">&times;</button>
      </div>
    </div>
  </div>
{/if}
