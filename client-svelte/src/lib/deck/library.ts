import { ACTIVE_DECK_KEY, captureSavedDeck, deleteDeck, freeDeckName, getDeckMeta, listFolders, requireSavedDeckUnchanged, setDeckFolder, setDeckSleeve, stampDeckMeta, writeSavedDeckData, type SavedDeckSnapshot } from '../../../../client/src/constants/storage';
import { withSavedDeckLibrary } from '../../../../client/src/services/savedDeckTransaction';

/** Use the same library lock and snapshot fence as the original deck controls. */
export async function duplicateDeck(source: SavedDeckSnapshot): Promise<string> {
  if (source.raw === null) throw new Error('The deck no longer exists.');
  const meta = getDeckMeta(source.name);
  return withSavedDeckLibrary(txn => {
    requireSavedDeckUnchanged(txn, source);
    const name = freeDeckName(txn, `${source.name} copy`, i => `${source.name} copy ${i}`);
    writeSavedDeckData(txn, name, source.raw!);
    stampDeckMeta(txn, name);
    if (meta?.sleeve) setDeckSleeve(txn, name, meta.sleeve);
    if (meta?.folderId && listFolders().some(folder => folder.id === meta.folderId)) setDeckFolder(txn, name, meta.folderId);
    return name;
  });
}
export async function removeDeck(source: SavedDeckSnapshot): Promise<void> {
  return withSavedDeckLibrary(txn => deleteDeck(txn, source));
}
export function selectDeck(name: string): boolean {
  if (captureSavedDeck(name).raw === null) return false;
  localStorage.setItem(ACTIVE_DECK_KEY, name);
  return true;
}
