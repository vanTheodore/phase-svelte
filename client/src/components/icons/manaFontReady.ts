let manaFontReady = false;
let loadStarted = false;
const readyListeners = new Set<() => void>();

function markReady(): void {
  manaFontReady = true;
  for (const listener of readyListeners) listener();
}

function startManaFontLoad(): void {
  if (loadStarted) return;
  loadStarted = true;
  // Non-browser env (SSR/tests without a DOM) or a browser lacking the Font
  // Loading API: treat as ready so consumers fall straight through to the glyph
  // path rather than being pinned on fallback text forever.
  if (typeof document === "undefined" || !("fonts" in document)) {
    manaFontReady = true;
    return;
  }
  document.fonts.load("1em Mana").then(markReady, markReady);
}

export function subscribeManaFont(listener: () => void): () => void {
  readyListeners.add(listener);
  startManaFontLoad();
  return () => {
    readyListeners.delete(listener);
  };
}


export function getManaFontReady(): boolean { return manaFontReady; }
