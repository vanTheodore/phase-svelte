import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  safe: vi.fn<() => Promise<boolean>>(),
  remove: vi.fn(), init: vi.fn(), disable: vi.fn(), arm: vi.fn(), dispose: vi.fn(),
}));
vi.mock('../../../client/src/services/audioHealth', () => ({ audioDeviceSafe: mocks.safe }));
vi.mock('../../../client/src/audio/AudioManager', () => ({
  audioManager: { disable: mocks.disable, armDeviceOpen: mocks.arm, dispose: mocks.dispose },
  initAudioOnInteraction: mocks.init,
}));
import { mountAudio } from './audio';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.init.mockReturnValue(mocks.remove);
});

describe('application audio lifecycle', () => {
  it('checks the original device guard before arming and removes gesture listeners on unmount', async () => {
    mocks.safe.mockResolvedValue(true);
    const cleanup = mountAudio();
    expect(mocks.arm).not.toHaveBeenCalled();
    await Promise.resolve();
    expect(mocks.arm).toHaveBeenCalledOnce();
    expect(mocks.init).toHaveBeenCalledOnce();
    expect(mocks.disable).not.toHaveBeenCalled();
    cleanup();
    expect(mocks.remove).toHaveBeenCalledOnce();
    expect(mocks.dispose).toHaveBeenCalledOnce();
  });
  it('does not open a device declared wedged', async () => {
    mocks.safe.mockResolvedValue(false);
    const cleanup = mountAudio();
    await Promise.resolve();
    expect(mocks.disable).toHaveBeenCalledOnce();
    expect(mocks.disable.mock.invocationCallOrder[0]).toBeLessThan(mocks.arm.mock.invocationCallOrder[0]);
    cleanup();
  });
  it('does not install listeners after a late verdict on an unmounted shell', async () => {
    let resolve!: (safe: boolean) => void;
    mocks.safe.mockReturnValue(new Promise(r => { resolve = r; }));
    const cleanup = mountAudio();
    cleanup(); resolve(true); await Promise.resolve();
    expect(mocks.arm).not.toHaveBeenCalled();
    expect(mocks.init).not.toHaveBeenCalled();
    expect(mocks.dispose).toHaveBeenCalledOnce();
  });
});
