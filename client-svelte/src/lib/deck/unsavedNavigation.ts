/** Document unloads use the browser's beforeunload prompt instead. */
export function shouldConfirmNavigation(dirty: boolean, willUnload: boolean, from: URL | undefined, to: URL | undefined): boolean {
  if (!dirty || willUnload) return false;
  // A fragment-only navigation leaves the editor mounted and its state intact.
  if (from && to && from.pathname === to.pathname && from.search === to.search) return false;
  return true;
}
