import { initializeHostPlatform } from '../../../client/src/services/platform';
import { importLegacyStorage } from '../../../client/src/services/legacyMigration';
import { initializeConnectivity } from '../../../client/src/stores/connectivityStoreCore';

/** Settle the original client's storage and offline policy before mounting routes. */
export async function initializeApplication(
  steps: { platform: () => Promise<unknown>; migration: () => Promise<void>; connectivity: () => Promise<void> } = {
    platform: initializeHostPlatform,
    migration: importLegacyStorage,
    connectivity: initializeConnectivity,
  },
): Promise<void> {
  await steps.platform();
  await steps.migration();
  await steps.connectivity();
}
