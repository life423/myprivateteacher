import { describe, expect, it } from 'vitest';
import { checkBuild } from './WordBuild.jsx';
import { ladderCues } from '../../shared/ladderCues.js';
import { popSounds } from '../../shared/popSounds.js';

describe('the hero word build', () => {
  it('waits until every sound box has a tile', () => {
    expect(checkBuild([null, null, null])).toBe('building');
    expect(checkBuild(['sh', 'i', null])).toBe('building');
  });
  it('accepts ship as three sounds, sh i p, and nothing else', () => {
    expect(checkBuild(['sh', 'i', 'p'])).toBe('built');
    expect(checkBuild(['p', 'i', 'sh'])).toBe('wrong');
  });
  it('has a recorded clip for every sound and for the word', () => {
    for (const id of [popSounds.sh, popSounds['short-i'], popSounds.p, ladderCues.ship]) expect(id).toMatch(/^[0-9a-f]{16}$/);
  });
});
