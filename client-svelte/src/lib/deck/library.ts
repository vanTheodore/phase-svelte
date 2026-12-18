import { ACTIVE_DECK_KEY, captureSavedDeck, deleteDeck, freeDeckName, getDeckMeta, listFolders, requireSavedDeckUnchanged, setDeckFolder, setDeckSleeve, stampDeckMeta, writeSavedDeckData, createFolder, renameFolder, deleteFolder, toggleDeckStar, type SavedDeckSnapshot } from '../../../../client/src/constants/storage';
import { withSavedDeckLibrary } from '../../../../client/src/services/savedDeckTransaction';

/** Use the same library lock and snapshot fence as the original deck controls. */
export async function duplicateDeck(source: SavedDeckSnapshot): Promise<string> {
  if (source.raw === null) throw new Error('The deck no longer exists.');
  return withSavedDeckLibrary(txn => {
    requireSavedDeckUnchanged(txn, source);
    const meta = getDeckMeta(source.name);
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

/** Organize under the same cross-tab transaction and byte fence as the original client. */
export async function createDeckFolder(name: string): Promise<void> {
  await withSavedDeckLibrary(txn => { if (!createFolder(txn, name)) throw new Error('Enter a folder name.'); });
}
export async function renameDeckFolder(id: string, name: string): Promise<void> {
  await withSavedDeckLibrary(txn => {
    if (!name.trim()) throw new Error('Enter a folder name.');
    if (!listFolders().some(folder => folder.id === id)) throw new Error('This folder no longer exists.');
    renameFolder(txn, id, name);
  });
}
export async function deleteDeckFolder(id: string): Promise<void> {
  await withSavedDeckLibrary(txn => {
    if (!listFolders().some(folder => folder.id === id)) throw new Error('This folder no longer exists.');
    deleteFolder(txn, id);
  });
}
export async function assignDeckFolder(source: SavedDeckSnapshot, folderId: string | null): Promise<void> {
  await withSavedDeckLibrary(txn => {
    requireSavedDeckUnchanged(txn, source);
    if (folderId !== null && !listFolders().some(folder => folder.id === folderId)) throw new Error('This folder no longer exists.');
    setDeckFolder(txn, source.name, folderId);
  });
}
export async function starDeck(source: SavedDeckSnapshot): Promise<void> {
  await withSavedDeckLibrary(txn => { requireSavedDeckUnchanged(txn, source); toggleDeckStar(txn, source.name); });
}
