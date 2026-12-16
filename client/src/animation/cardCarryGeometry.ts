export function carryFace(surface: Element): HTMLElement | null {
  return surface.querySelector<HTMLElement>("[data-card-carry]");
}

/** Carry moves the face without changing the gesture surface's layout box. */
export function carryFaceRect(surface: Element): DOMRect {
  const face = carryFace(surface)?.getBoundingClientRect();
  return face?.width && face.height ? face : surface.getBoundingClientRect();
}
