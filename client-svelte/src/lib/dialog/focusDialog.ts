/** Keep keyboard focus in an opened dialog and return it to its launcher. */
export function focusDialog(node: HTMLElement) {
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const focusables = () => [...node.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter(el => el.getClientRects().length > 0);
  (focusables()[0] ?? node).focus();
  const trap = (event: KeyboardEvent) => {
    if (event.key !== 'Tab') return;
    const items = focusables();
    if (!items.length) { event.preventDefault(); node.focus(); return; }
    const current = items.indexOf(document.activeElement as HTMLElement);
    if (event.shiftKey && current <= 0) { event.preventDefault(); items[items.length - 1].focus(); }
    else if (!event.shiftKey && (current < 0 || current === items.length - 1)) { event.preventDefault(); items[0].focus(); }
  };
  node.addEventListener('keydown', trap);
  return { destroy() { node.removeEventListener('keydown', trap); if (previous?.isConnected) previous.focus(); } };
}
