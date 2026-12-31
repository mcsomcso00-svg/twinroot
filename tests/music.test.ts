import { describe, expect, it } from 'vitest';
import { SONGS, pitch, readBar } from '../src/audio/music';

describe.each(Object.entries(SONGS))('the song for %s', (name, song) => {
  it('has whole bars', () => {
    for (const bar of song.tune) {
      const written = bar.replace(/1[01]/g, 'n').length;
      expect(written, bar).toBe(8);
      expect(readBar(bar).every((n) => n === null || n === '-' || Number.isInteger(n)), bar).toBe(true);
    }
    expect(song.drums).toHaveLength(16);
    expect([8, 16]).toContain(song.bass.length);
    expect(song.chords.length % song.tune.length === 0 || song.tune.length % song.chords.length === 0).toBe(true);
  });

  it('stays where ears and small speakers can follow', () => {
    for (const bar of song.tune) for (const n of readBar(bar)) if (typeof n === 'number') {
      expect(pitch(song, n, 1), `${name} ${n}`).toBeGreaterThan(100);
      expect(pitch(song, n, 1), `${name} ${n}`).toBeLessThan(2200);
    }
  });
});

it('fights are faster than walking, and a furious boss is the fastest', () => {
  const calm = ['grass', 'wood', 'water', 'sun', 'moon', 'fire', 'dark'] as const;
  expect(SONGS.fight.pace).toBeGreaterThan(Math.max(...calm.map((m) => SONGS[m].pace)));
  expect(SONGS.boss.pace).toBeGreaterThan(SONGS.fight.pace);
  expect(SONGS.rage.pace).toBeGreaterThan(SONGS.boss.pace);
});
