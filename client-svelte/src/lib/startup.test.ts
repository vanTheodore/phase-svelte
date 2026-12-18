import { describe, expect, it, vi } from 'vitest';
import { initializeApplication } from './startup';

describe('application startup', () => {
  it('awaits platform, storage migration and connectivity in order', async () => {
    const sequence: string[] = [];
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    const platform = vi.fn(async () => { sequence.push('platform'); await pending; });
    const migration = vi.fn(async () => { sequence.push('migration'); });
    const connectivity = vi.fn(async () => { sequence.push('connectivity'); });
    const start = initializeApplication({ platform, migration, connectivity });
    expect(sequence).toEqual(['platform']);
    release(); await start;
    expect(sequence).toEqual(['platform', 'migration', 'connectivity']);
  });
  it('does not proceed to connectivity after failed migration', async () => {
    const connectivity = vi.fn(async () => {});
    await expect(initializeApplication({ platform: async () => null, migration: async () => { throw Error('storage'); }, connectivity })).rejects.toThrow('storage');
    expect(connectivity).not.toHaveBeenCalled();
  });
});
