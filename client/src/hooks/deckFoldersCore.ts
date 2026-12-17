import type { DeckFolder, DeckMeta } from "../constants/storage";

export interface FolderGroup {
  folder: DeckFolder;
  decks: string[];
}

export interface GroupedDecks {
  /** Starred decks, lifted out of their folder and pinned above everything. */
  starred: string[];
  /** Every folder in display order — including empty ones, so they remain
   * visible as move targets. */
  folders: FolderGroup[];
  /** Decks belonging to no folder. */
  unfiled: string[];
}

/**
 * Pure grouping authority shared by the deck library and the builder's deck
 * switcher. `deckNames` is assumed to already be in the caller's desired sort
 * order; that order is preserved within each section. A deck appears in
 * exactly one place: Starred if starred, else its folder, else Unfiled. A
 * deck whose `folderId` no longer matches any folder falls through to Unfiled,
 * so a dangling reference is self-healing rather than hidden.
 */
export function groupSavedDecks(
  deckNames: string[],
  metaOf: (name: string) => DeckMeta | null,
  folders: DeckFolder[],
): GroupedDecks {
  const folderIds = new Set(folders.map((f) => f.id));
  const starred: string[] = [];
  const unfiled: string[] = [];
  const byFolder = new Map<string, string[]>();

  for (const name of deckNames) {
    const meta = metaOf(name);
    if (meta?.starred) {
      starred.push(name);
      continue;
    }
    const folderId = meta?.folderId;
    if (folderId && folderIds.has(folderId)) {
      const bucket = byFolder.get(folderId);
      if (bucket) bucket.push(name);
      else byFolder.set(folderId, [name]);
    } else {
      unfiled.push(name);
    }
  }

  return {
    starred,
    folders: folders.map((folder) => ({
      folder,
      decks: byFolder.get(folder.id) ?? [],
    })),
    unfiled,
  };
}
