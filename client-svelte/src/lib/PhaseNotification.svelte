<script lang="ts">
  import { appNotificationStore } from '../../../client/src/stores/appToastStoreCore';
</script>

<section aria-label="Shared Phase notification" class="mt-10 rounded-lg border border-stone-700 p-5">
  <h2 class="text-lg font-semibold">Shared notification store</h2>
  <p class="mt-2 text-sm leading-relaxed text-stone-400">This uses the original Phase notification state through its vanilla Zustand API, not a game session.</p>
  <button class="mt-4 rounded border border-amber-300 px-3 py-2 text-sm text-amber-200 hover:bg-stone-800" onclick={() => appNotificationStore.getState().showNotification({ title: 'Shared state', description: 'A Phase notification from Svelte.' })}>Show notification</button>
</section>
