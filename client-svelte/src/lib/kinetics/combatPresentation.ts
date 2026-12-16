import { director } from '../../../../client/src/animation/director';
import { stepLandings } from '../../../../client/src/animation/stepLandings';
import { presentDamageDealt } from '../../../../client/src/animation/choreography/damageDealt';
import { presentGroupedDamageFlurry } from '../../../../client/src/animation/choreography/groupedDamageFlurry';
import { presentLifeChanged } from '../../../../client/src/animation/choreography/lifeChanged';
import { routeDamageHit } from '../../../../client/src/animation/choreography/damageRouting';
import { cancelCardSlams } from '../../../../client/src/components/animation/CardSlamAnimation';
import { applyScreenShake } from '../../../../client/src/components/animation/ScreenShake';
import { ParticleSystem } from '../../../../client/src/components/animation/particleSystem';
import { emitPlayerDamage, emitHealEffect, emitSlamImpact, emitDamageFlurry } from '../../../../client/src/components/animation/particleEffects';
import { audioManager } from '../../../../client/src/audio/AudioManager';
import { preferencesStore } from '../../../../client/src/stores/preferencesStoreCore';
import { useAnimationStore, type AnimationStore } from '../../../../client/src/stores/animationStoreCore';
import { useGameStore } from '../../../../client/src/stores/gameStoreCore';
import type { ClassicPresenter, ChoreographyContext, Point } from '../../../../client/src/animation/presenters/types';
import type { TargetRef } from '../../../../client/src/adapter/types';
import { mountFlightPresentation } from './flightPresentation';

/** The original Classic combat/life choreographies on Svelte's rendered board.
 * Other event families are not claimed by this presenter. */
export function mountCombatPresentation(): () => void {
  const canvas = document.createElement('canvas');
  canvas.dataset.combatParticles = '';
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '55' });
  document.body.append(canvas);
  const particles = new ParticleSystem(); particles.attach(canvas);
  const resize = () => particles.resize(); window.addEventListener('resize', resize);
  const detach = director.attachPresenter();
  const flights = mountFlightPresentation();
  let lifetime = new AbortController();
  let current: ReturnType<typeof stepLandings> | null = null;
  let stepTimers = new Set<ReturnType<typeof setTimeout>>();
  const overlays = new Set<HTMLElement>();
  const animations = new Set<Animation>();
  let stopShake: (() => void) | undefined;
  let vignette: HTMLElement | null = null;
  const center = (rect: DOMRect): Point => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
  const card = (id: number) => document.querySelector<HTMLElement>(`[data-permanent-card][data-object-id="${id}"]`);
  const position = (id: number) => { const el = card(id); return el ? center(el.getBoundingClientRect()) : null; };
  const hud = (id: number) => { const el = document.querySelector<HTMLElement>(`[data-player-hud="${id}"]`); return el ? center(el.getBoundingClientRect()) : { x: innerWidth / 2, y: innerHeight / 2 }; };
  const schedule = (fn: () => void, delay: number) => {
    const timer = setTimeout(() => { stepTimers.delete(timer); if (!lifetime.signal.aborted) fn(); }, Math.max(0, delay));
    stepTimers.add(timer);
  };
  const clearStep = () => { current?.cancel(); current = null; for (const timer of stepTimers) clearTimeout(timer); stepTimers.clear(); vignette?.remove(); vignette = null; };
  const cancel = () => {
    lifetime.abort(); clearStep(); flights.cancel(); cancelCardSlams(); stopShake?.(); stopShake = undefined;
    for (const anim of animations) anim.cancel(); animations.clear();
    for (const node of overlays) node.remove(); overlays.clear();
    particles.detach(); particles.attach(canvas);
    lifetime = new AbortController();
  };
  const present = (state: AnimationStore) => {
    clearStep();
    const step = state.activeStep;
    if (!step) { cancelCardSlams(); return; }
    const prefs = preferencesStore.getState();
    const pace = state.pace ?? prefs.animationSpeedMultiplier;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const quality = prefs.vfxQuality;
    const landings = stepLandings(step.effects); current = landings;
    flights.present(step, pace);
    const float = (point: Point, value: number, color: string) => {
      const el = document.createElement('div'); el.dataset.combatFloat = '';
      el.textContent = value > 0 ? `+${value}` : String(value);
      Object.assign(el.style, { position: 'fixed', left: `${point.x}px`, top: `${point.y}px`, pointerEvents: 'none', color, fontSize: '1.5rem', fontWeight: 'bold', textShadow: '0 1px 4px rgba(0,0,0,0.8)', zIndex: '60' });
      document.body.append(el); overlays.add(el);
      const animation = el.animate(still ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: 'translateY(0) scale(1.2)' }, { opacity: 0, transform: 'translateY(-60px) scale(1)' }], { duration: 800 * pace, fill: 'forwards' });
      animations.add(animation); const done = () => { animations.delete(animation); overlays.delete(el); el.remove(); };
      animation.onfinish = done; animation.oncancel = done;
    };
    const showVignette = (amount: number) => {
      if (quality !== 'full') return;
      vignette?.remove(); vignette = document.createElement('div'); vignette.dataset.damageVignette = '';
      const opacity = Math.min(Math.max(amount * .15, .2), .8);
      Object.assign(vignette.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '45', background: `radial-gradient(ellipse at center, transparent 40%, rgba(239,68,68,${opacity}) 100%)` });
      document.body.append(vignette);
      if (!still) vignette.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 * pace });
    };
    const shake: ClassicPresenter['screenShake'] = intensity => {
      if (still || quality !== 'full') return;
      const board = document.querySelector<HTMLElement>('[data-board-grid]');
      if (board) { stopShake?.(); stopShake = applyScreenShake(board, intensity, pace); }
    };
    const classic = {
      center, cardElement: card, objectPosition: position, playerHudPosition: hud,
      damageTargetPosition: (target: TargetRef) => 'Player' in target ? hud(target.Player) : position(target.Object) ?? { x: innerWidth / 2, y: innerHeight / 2 },
      spawnFloat: float, scheduleStepTimeout: schedule, showVignette,
      clearVignette: () => { vignette?.remove(); vignette = null; }, screenShake: shake,
      landDamageHit: (point: Point, amount: number, player: boolean, show = true, shakeAmount = amount) => {
        audioManager.playSfx('DamageDealt'); if (show) float(point, -amount, '#ef4444');
        if (quality === 'full') shake(shakeAmount >= 7 ? 'heavy' : shakeAmount >= 4 ? 'medium' : 'light');
        if (player) { showVignette(amount); schedule(() => { vignette?.remove(); vignette = null; }, 500 * pace); }
      },
      particles: {
        playerDamage: (x: number, y: number, amount: number) => { if (!still) emitPlayerDamage(particles, x, y, amount); },
        healEffect: (x: number, y: number, amount: number) => { if (!still) emitHealEffect(particles, x, y, amount); },
        slamImpact: (x: number, y: number, amount: number) => { if (!still) emitSlamImpact(particles, x, y, amount); },
        damageFlurry: (from: Point[], to: Point, count: number, total: number, duration: number) => { if (!still) emitDamageFlurry(particles, from, to, count, total, duration); },
      },
    } as unknown as ClassicPresenter;
    const cardVfx: ChoreographyContext['cardVfx'] = { available: false, present: (_spec, fallback) => fallback(), presentBlow: (_spec, fallback) => fallback };
    const context = { classic, cardVfx, landings, pace, reduceMotion: still, vfxQuality: quality, stepEffects: step.effects, owningStepMs: step.duration, snapshotSeq: step.snapshotSeq, presentationLifetime: lifetime.signal };
    for (const effect of step.effects) {
      if (effect.event.type === 'DamageDealt') {
        if (!routeDamageHit(effect, context, () => false).deferred) presentDamageDealt(effect, context);
      } else if (effect.event.type === 'GroupedDamageFlurry') presentGroupedDamageFlurry(effect, context);
      else if (effect.event.type === 'LifeChanged') presentLifeChanged(effect, context);
    }
    director.presented(step);
  };
  const stopAnimation = useAnimationStore.subscribe((next, previous) => {
    if (next.presentationCancellationGeneration !== previous.presentationCancellationGeneration || next.abandonedSnapshotSeq !== previous.abandonedSnapshotSeq) cancel();
    if (next.activeGeneration !== previous.activeGeneration) present(next);
  });
  const stopGame = useGameStore.subscribe((next, previous) => {
    if (next.pendingUndoId !== previous.pendingUndoId || next.rewindCount !== previous.rewindCount || next.gameSessionGeneration !== previous.gameSessionGeneration) cancel();
  });
  present(useAnimationStore.getState());
  return () => { stopAnimation(); stopGame(); cancel(); flights.destroy(); lifetime.abort(); detach(); window.removeEventListener('resize', resize); particles.detach(); canvas.remove(); };
}
