import { readable, type Readable } from 'svelte/store';

/** Adapt an existing imperative store; never create or own its state. */
export function toReadable<T>(store: {
  getState(): T;
  subscribe(listener: (state: T, previous: T) => void): () => void;
}): Readable<T> {
  return readable(store.getState(), (set) => {
    // Re-read on every subscription: the store may have changed while idle.
    set(store.getState());
    return store.subscribe((state) => set(state));
  });
}
