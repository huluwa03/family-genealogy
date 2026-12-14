import { describe, expect, it } from 'vitest';
import type { Member } from '../../types/genealogy';
import {
  buildFullTreeLayout,
  buildLocalLineageLayout,
  extractLocalLineageMembers,
} from '../lineageGraph';

function make7GenMembers(): Member[] {
  const members: Member[] = [];
  for (let g = 1; g <= 7; g++) {
    const id = `m-g${g}`;
    const spouseId = `s-g${g}`;
    members.push({
      id,
      name: `第${g}代主干`,
      gender: 'male',
      generation: g,
      generationName: `第${g}世`,
      fatherId: g > 1 ? `m-g${g - 1}` : '',
      motherId: g > 1 ? `s-g${g - 1}` : '',
      spouseIds: [spouseId],
      birthDate: `${1900 + g * 20}-01-01`,
      deathDate: '',
      avatar: '',
      summary: '',
      bio: '',
    });
    members.push({
      id: spouseId,
      name: `第${g}代配偶`,
      gender: 'female',
      generation: g,
      generationName: `第${g}世配偶`,
      fatherId: '',
      motherId: '',
      spouseIds: [id],
      birthDate: `${1901 + g * 20}-01-01`,
      deathDate: '',
      avatar: '',
      summary: '',
      bio: '',
    });
  }
  return members;
}

describe('lineageGraph', () => {
  it('extracts exact up-3 and down-3 generations around g4 (covering g1..g7)', () => {
    const members = make7GenMembers();
    const { relGenMap } = extractLocalLineageMembers(members, 'm-g4', 3, 3);

    expect(relGenMap.get('m-g4')).toBe(0);
    expect(relGenMap.get('s-g4')).toBe(0);
    expect(relGenMap.get('m-g1')).toBe(-3);
    expect(relGenMap.get('s-g1')).toBe(-3);
    expect(relGenMap.get('m-g7')).toBe(3);
    expect(relGenMap.get('s-g7')).toBe(3);

    const layout = buildLocalLineageLayout(members, 'm-g4', 3, 3);
    expect(layout.levels.map((l) => l.levelKey)).toEqual([-3, -2, -1, 0, 1, 2, 3]);
    expect(layout.nodes.find((n) => n.member.id === 'm-g4')?.isCenter).toBe(true);
  });

  it('caps extraction strictly to 3 generations up or down', () => {
    const members = make7GenMembers();

    // From g1, should only descend to g4 (levels 0..3), NOT g5..g7
    const downOnly = extractLocalLineageMembers(members, 'm-g1', 3, 3);
    expect(downOnly.relGenMap.has('m-g4')).toBe(true);
    expect(downOnly.relGenMap.has('m-g5')).toBe(false);

    // From g7, should only ascend to g4 (levels -3..0), NOT g1..g3
    const upOnly = extractLocalLineageMembers(members, 'm-g7', 3, 3);
    expect(upOnly.relGenMap.has('m-g4')).toBe(true);
    expect(upOnly.relGenMap.has('m-g3')).toBe(false);
  });

  it('guards against circular parent references without infinite loops', () => {
    const cyclic: Member[] = [
      {
        id: 'a',
        name: 'A',
        gender: 'male',
        generation: 1,
        generationName: '1',
        fatherId: 'b',
        motherId: '',
        spouseIds: [],
        birthDate: '',
        deathDate: '',
        avatar: '',
        summary: '',
        bio: '',
      },
      {
        id: 'b',
        name: 'B',
        gender: 'male',
        generation: 2,
        generationName: '2',
        fatherId: 'a',
        motherId: '',
        spouseIds: [],
        birthDate: '',
        deathDate: '',
        avatar: '',
        summary: '',
        bio: '',
      },
    ];

    const res = extractLocalLineageMembers(cyclic, 'a', 3, 3);
    expect(res.members.length).toBe(2);
  });

  it('lays out full tree without overlapping nodes in any generation row', () => {
    const members = make7GenMembers();
    const layout = buildFullTreeLayout(members);
    expect(layout.nodes.length).toBe(14);

    // Check pairwise non-overlap on every row
    for (let i = 0; i < layout.nodes.length; i++) {
      for (let j = i + 1; j < layout.nodes.length; j++) {
        const a = layout.nodes[i];
        const b = layout.nodes[j];
        if (a.levelKey !== b.levelKey) continue;
        const overlapX = a.x < b.x + b.width && a.x + a.width > b.x;
        expect(overlapX).toBe(false);
      }
    }
  });
});
