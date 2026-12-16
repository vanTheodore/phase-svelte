import { audioManager, initAudioOnInteraction } from '../../../client/src/audio/AudioManager';
import { audioDeviceSafe } from '../../../client/src/services/audioHealth';
import { audioHealthStore } from '../../../client/src/stores/audioHealthStoreCore';

/** Use Phase's audio manager, theme selection, preferences and device guard.
 * The application owns the gesture listeners; a late device verdict may not
 * install listeners after the shell has unmounted. */
export function mountAudio(): () => void {
  let disposed = false;
  let removeGestureListeners: (() => void) | undefined;
  void audioDeviceSafe().then(safe => {
    if (disposed) return;
    if (!safe) {
      audioManager.disable();
      audioHealthStore.getState().setUnavailable('device-wedged');
    }
    audioManager.armDeviceOpen();
    removeGestureListeners = initAudioOnInteraction();
  });
  return () => {
    disposed = true;
    removeGestureListeners?.();
    audioManager.dispose();
  };
}
