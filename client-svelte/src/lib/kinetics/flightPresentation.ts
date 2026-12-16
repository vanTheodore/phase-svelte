import { CardVfxController, cardVfxSupported, type FaceRequest } from '../../../../client/src/components/animation/cardVfx/cardVfxController';
import { sourceElement, ownNode, provisionalNode, playerHudSurface } from '../../../../client/src/components/animation/cardVfx/cardAnchors';
import { cardFlightSpecFor, type CardFlightSpec } from '../../../../client/src/components/animation/cardVfx/cardFlightSpecs';
import type { AnimationStep } from '../../../../client/src/animation/types';
import { useAnimationStore } from '../../../../client/src/stores/animationStoreCore';
import { useGameStore } from '../../../../client/src/stores/gameStoreCore';
import { preferencesStore } from '../../../../client/src/stores/preferencesStoreCore';
import { CARD_BACK_URL, fetchCardImageAsset, fetchCardImageAssetByOracleId, fetchTokenImageAssetByRef } from '../../../../client/src/services/scryfall';
import { cardBackCandidate, cardCandidateGroups, semanticCardCandidateGroups } from '../../../../client/src/services/visualPacks/candidateKeys';
import { visualPackRepository } from '../../../../client/src/services/visualPacks/repository';
import { connectivityStore, selectEffectiveOffline } from '../../../../client/src/stores/connectivityStoreCore';
import type { CardImageSource } from '../../../../client/src/services/visualPacks/types';

/** Svelte host for the original controller and scene. The original Director
 * remains the only step clock; this host offers only flight specs so effects
 * whose Classic fallback is not yet ported are not silently claimed. */
export function mountFlightPresentation() {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let controller: CardVfxController | null = null;
  let canvas: HTMLCanvasElement | null = null;
  const pending = new Map<number, { alive: boolean }>();
  let generation = 0;
  const classicNodes = new Map<HTMLElement, Animation>();
  const enabled = () => {
    const prefs = preferencesStore.getState();
    return prefs.cardAnimationStyle === 'webgl' && prefs.vfxQuality !== 'minimal' && !motion.matches && cardVfxSupported();
  };
  const sourceUrl = (source: Extract<CardImageSource, { src: string }>) => {
    if (source.kind !== 'remote') return source.src;
    const url = new URL(source.src, location.href); url.searchParams.set('cors', '1'); return url.toString();
  };
  function load(sources: CardImageSource[], alive: () => boolean, ready: (image: HTMLImageElement) => void, failed: () => void) {
    let index = 0;
    const next = () => {
      if (!alive()) return;
      const source = sources[index++];
      if (!source || source.kind === 'fallback') { failed(); return; }
      const image = new Image(); image.crossOrigin = 'anonymous';
      image.onload = () => { if (alive()) ready(image); };
      image.onerror = next; image.src = sourceUrl(source);
    };
    next();
  }
  async function sourcesFor(request: Pick<FaceRequest, 'face' | 'size'>): Promise<CardImageSource[]> {
    const { face, size } = request;
    const offline = selectEffectiveOffline(connectivityStore.getState());
    const local = semanticCardCandidateGroups({ cardName: face.cardName, faceName: face.faceName ?? face.cardName, oracleId: face.oracleId?.toLowerCase(), variant: 'full_card', rung: size }).map(group => ({ requested: group.keys }));
    const first = await visualPackRepository.resolve({ groups: local, rung: size, allowRemote: false, remote: null });
    if (first.sources.some(source => source.kind === 'installed') || offline) return first.sources;
    const asset = face.isToken && face.tokenImageRef
      ? await fetchTokenImageAssetByRef(face.tokenImageRef, size)
      : face.oracleId ? await fetchCardImageAssetByOracleId(face.oracleId, face.faceName, size)
        : await fetchCardImageAsset(face.cardName, face.faceIndex, size);
    if (!asset) return first.sources;
    const groups = 'semantic' in asset ? cardCandidateGroups({ englishPrintingId: asset.semantic.englishPrintingId, oracleId: asset.semantic.oracleId, faceIndex: asset.semantic.faceIndex, variant: 'full_card', rung: size }).map(group => ({ requested: group.keys })) : [];
    return (await visualPackRepository.resolve({ groups, rung: size, allowRemote: true, remote: { src: asset.src, rungs: 'rungs' in asset ? asset.rungs : undefined } })).sources;
  }
  function publish(requests: FaceRequest[]) {
    const current = new Set(requests.map(request => request.token));
    for (const [token, state] of pending) if (!current.has(token)) { state.alive = false; pending.delete(token); }
    for (const request of requests) {
      if (pending.has(request.token)) continue;
      const state = { alive: true }; pending.set(request.token, state);
      const owner = controller;
      void sourcesFor(request).then(sources => load(sources, () => state.alive && owner === controller, image => owner?.faceReady(request.token, image), () => owner?.faceFailed(request.token)))
        .catch(() => { if (state.alive && owner === controller) owner?.faceFailed(request.token); });
    }
  }
  function classic(spec: CardFlightSpec, ownerGeneration: number) {
    if (generation !== ownerGeneration || motion.matches || preferencesStore.getState().vfxQuality === 'minimal' || spec.pace <= 0) return;
    const { from, to, ownerId } = spec.route;
    // The original Classic choreography has cast and two resolution arcs; it
    // does not invent a face or a generic flight for the other zone events.
    const mode = to === 'Stack' ? 'cast' : from === 'Stack' && to === 'Battlefield' ? 'resolve-permanent' : from === 'Stack' && to === 'Graveyard' ? 'resolve-spell' : null;
    if (!mode) return;
    const source = sourceElement(spec.route, spec.sourceId);
    const destination = ownNode(spec.route, spec.objectId) ?? provisionalNode(spec.route);
    const hud = playerHudSurface(ownerId);
    const center = (element: HTMLElement | null) => { const r = element?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth / 2, y: innerHeight / 2 }; };
    const start = center(source ?? hud), end = mode === 'resolve-spell' ? start : center(destination ?? hud);
    const snapshot = mode === 'cast' ? spec.endFace : spec.startFace;
    const el = document.createElement('div'); el.dataset.classicFlight = mode; el.dataset.objectId = String(spec.objectId); el.setAttribute('aria-hidden', 'true');
    Object.assign(el.style, { position: 'fixed', left: '0', top: '0', width: '80px', height: '112px', borderRadius: '6px', overflow: 'hidden', pointerEvents: 'none', zIndex: '45', background: 'rgba(0,0,0,.7)', color: 'white', fontSize: '10px', textAlign: 'center' });
    // A null snapshot carries no identity. Do not look up a hidden face.
    el.textContent = snapshot?.cardName ?? '';
    document.body.append(el);
    const point = (p: { x: number; y: number }, scale = 1) => `translate(${p.x - 40}px, ${p.y - 56}px) scale(${scale})`;
    const frames = mode === 'resolve-spell'
      ? [{ transform: point(start), opacity: 1 }, { transform: point(start, .3), opacity: 0 }]
      : [{ transform: point(start), opacity: 1 }, { transform: point({ x: (start.x + end.x) / 2, y: Math.min(start.y, end.y) - 100 }, 1.1), opacity: 1 }, { transform: point(end), opacity: 1 }];
    const animation = el.animate(frames, { duration: (mode === 'cast' ? 400 : 300) * Math.min(1, spec.pace), easing: 'ease-in-out', fill: 'forwards' });
    classicNodes.set(el, animation);
    const cleanup = () => { classicNodes.delete(el); el.remove(); };
    animation.onfinish = cleanup; animation.oncancel = cleanup;
    if (snapshot) void sourcesFor({ face: snapshot, size: 'normal' }).then(sources => load(sources, () => generation === ownerGeneration && classicNodes.has(el), image => { el.replaceChildren(image); Object.assign(image.style, { width: '100%', height: '100%', objectFit: 'cover' }); }, () => {})).catch(() => {});
  }
  function stop() {
    generation++;
    for (const [node, animation] of classicNodes) { animation.cancel(); node.remove(); }
    classicNodes.clear();
    // Invalidate loaders before unmount causes failed callbacks.
    for (const state of pending.values()) state.alive = false;
    pending.clear();
    const old = controller; controller = null; old?.unmount();
    canvas?.remove(); canvas = null;
  }
  function start() {
    if (controller || !enabled()) return;
    const prefs = preferencesStore.getState();
    const current = new CardVfxController(publish, prefs.vfxQuality === 'reduced' ? 'reduced' : 'full');
    controller = current;
    const currentGeneration = ++generation;
    canvas = document.createElement('canvas'); canvas.dataset.cardVfx = ''; canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '45', visibility: 'hidden' });
    document.body.append(canvas); current.mount(canvas);
    const offline = selectEffectiveOffline(connectivityStore.getState());
    void visualPackRepository.resolve({ groups: [{ requested: [cardBackCandidate()] }], rung: 'normal', allowRemote: !offline, remote: offline ? null : { src: CARD_BACK_URL } })
      .then(answer => load(answer.sources, () => generation === currentGeneration && controller === current, image => current.backSettled(image), () => current.backSettled(null)))
      .catch(() => { if (generation === currentGeneration && controller === current) current.backSettled(null); });
  }
  function sync() {
    if (!enabled()) stop();
    else if (controller) controller.setTier(preferencesStore.getState().vfxQuality === 'reduced' ? 'reduced' : 'full');
  }
  const unsubscribe = preferencesStore.subscribe(sync);
  motion.addEventListener('change', sync);
  return {
    present(step: AnimationStep & { snapshotSeq: number }, pace: number) {
      if (enabled()) start();
      const ownerGeneration = generation;
      const context = { pre: useGameStore.getState().gameState, post: useAnimationStore.getState().animationNewState, pace, owningStepMs: step.duration, snapshotSeq: step.snapshotSeq, stepEvents: step.effects.map(effect => effect.event) };
      for (const effect of step.effects) {
        const spec = cardFlightSpecFor(effect.event, context);
        if (spec) {
          const fallback = () => classic(spec, ownerGeneration);
          if (controller && enabled()) controller.present(spec, fallback);
          else fallback();
        }
      }
    },
    cancel: stop,
    destroy() { unsubscribe(); motion.removeEventListener('change', sync); stop(); },
  };
}
