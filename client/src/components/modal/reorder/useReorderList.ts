import { useCallback, useState } from "react";
import { canReorder, moveReorderItem } from "../../../game/reorderCore";
export { canReorder, moveReorderItem, isReorderOf } from "../../../game/reorderCore";

/**
 * Keeps a local permutation for full-list prompts, including trigger and library orders.
 * The caller seeds or resets the list and submits the finished order.
 */
export function useReorderList<T>(
  initial: T[] | (() => T[]),
  allowMove?: (from: number, to: number) => boolean,
) {
  const [order, setOrder] = useState(initial);
  const canMove = useCallback(
    (from: number, to: number) => canReorder(from, to, order.length, allowMove),
    [order.length, allowMove],
  );
  const move = useCallback((from: number, to: number) => {
    setOrder((current) => {
      if (from === to || !canReorder(from, to, current.length, allowMove)) return current;
      return moveReorderItem(current, from, to);
    });
  }, [allowMove]);
  return { order, setOrder, canMove, move };
}
