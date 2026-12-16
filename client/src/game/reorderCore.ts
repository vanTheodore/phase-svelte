/** Checks index bounds and any move restriction supplied by the prompt. */
export function canReorder(
  from: number,
  to: number,
  length: number,
  allowMove?: (from: number, to: number) => boolean,
) {
  return Number.isInteger(from) && Number.isInteger(to) &&
    from >= 0 && from < length && to >= 0 && to < length &&
    (!allowMove || allowMove(from, to));
}

/** Moves an item between validated indices in a copy of the caller’s order. */
export function moveReorderItem<T>(order: T[], from: number, to: number): T[] {
  const next = order.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/** Checks that a proposed order still contains the current selection of unique items. */
export function isReorderOf<T>(current: T[], next: T[]): boolean {
  return current.length === next.length && current.every((item) => next.includes(item));
}
