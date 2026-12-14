import type {
  GraphLayoutResult,
  LevelBanner,
  Member,
  PositionedNode,
  TreeEdge,
} from '../types/genealogy';

export const NODE_WIDTH = 172;
export const NODE_HEIGHT = 72;
const SPOUSE_GAP = 18;
const UNIT_GAP_X = 36;
const LEVEL_GAP_Y = 128;
const PAD_X = 140;
const PAD_Y = 56;

interface CoupleUnit {
  unitId: string;
  primary: Member;
  spouse?: Member;
  levelKey: number;
  width: number;
  x: number;
  y: number;
  parentUnitId?: string;
}

function choosePrimaryAndSpouse(
  a: Member,
  b: Member | undefined,
  memberMap: Map<string, Member>
): [Member, Member | undefined] {
  if (!b) return [a, undefined];
  const aHasBloodParents = Boolean((a.fatherId && memberMap.has(a.fatherId)) || (a.motherId && memberMap.has(a.motherId)));
  const bHasBloodParents = Boolean((b.fatherId && memberMap.has(b.fatherId)) || (b.motherId && memberMap.has(b.motherId)));
  if (bHasBloodParents && !aHasBloodParents) return [b, a];
  if (aHasBloodParents && !bHasBloodParents) return [a, b];
  if (a.gender === 'male' && b.gender === 'female') return [a, b];
  if (b.gender === 'male' && a.gender === 'female') return [b, a];
  return [a, b];
}

function layoutUnits(
  members: Member[],
  levelOfMember: (m: Member) => number,
  levelLabel: (levelKey: number) => string,
  centerId?: string
): GraphLayoutResult {
  if (members.length === 0) {
    return { nodes: [], edges: [], levels: [], width: 720, height: 320 };
  }

  const memberMap = new Map(members.map((m) => [m.id, m]));
  const paired = new Set<string>();
  const units: CoupleUnit[] = [];
  const memberToUnit = new Map<string, CoupleUnit>();

  const orderedMembers = [...members].sort((a, b) => {
    const la = levelOfMember(a);
    const lb = levelOfMember(b);
    if (la !== lb) return la - lb;
    return a.id.localeCompare(b.id);
  });

  for (const m of orderedMembers) {
    if (paired.has(m.id)) continue;
    const myLevel = levelOfMember(m);
    const spouseCandidateId = m.spouseIds.find((sid) => {
      const s = memberMap.get(sid);
      return Boolean(s && !paired.has(sid) && levelOfMember(s) === myLevel);
    });
    const spouse = spouseCandidateId ? memberMap.get(spouseCandidateId) : undefined;
    const [primary, partner] = choosePrimaryAndSpouse(m, spouse, memberMap);

    paired.add(primary.id);
    if (partner) paired.add(partner.id);

    const unit: CoupleUnit = {
      unitId: partner ? `${primary.id}__${partner.id}` : primary.id,
      primary,
      spouse: partner,
      levelKey: myLevel,
      width: partner ? NODE_WIDTH * 2 + SPOUSE_GAP : NODE_WIDTH,
      x: 0,
      y: 0,
    };
    units.push(unit);
    memberToUnit.set(primary.id, unit);
    if (partner) memberToUnit.set(partner.id, unit);
  }

  // Link parent unit for each unit
  for (const unit of units) {
    const parentId =
      (unit.primary.fatherId && memberToUnit.has(unit.primary.fatherId) && unit.primary.fatherId) ||
      (unit.primary.motherId && memberToUnit.has(unit.primary.motherId) && unit.primary.motherId) ||
      (unit.spouse?.fatherId && memberToUnit.has(unit.spouse.fatherId) && unit.spouse.fatherId) ||
      (unit.spouse?.motherId && memberToUnit.has(unit.spouse.motherId) && unit.spouse.motherId) ||
      '';

    if (parentId) {
      const pUnit = memberToUnit.get(parentId);
      if (pUnit && pUnit.unitId !== unit.unitId && pUnit.levelKey < unit.levelKey) {
        unit.parentUnitId = pUnit.unitId;
      }
    }
  }

  const levelKeys = Array.from(new Set(units.map((u) => u.levelKey))).sort((a, b) => a - b);
  const unitsByLevel = new Map<number, CoupleUnit[]>();
  for (const lk of levelKeys) {
    unitsByLevel.set(
      lk,
      units.filter((u) => u.levelKey === lk)
    );
  }

  // Initial top-down placement grouped by parent X coordinate
  const unitMap = new Map(units.map((u) => [u.unitId, u]));
  levelKeys.forEach((lk, rowIdx) => {
    const rowUnits = unitsByLevel.get(lk) || [];
    rowUnits.sort((a, b) => {
      const pa = a.parentUnitId ? unitMap.get(a.parentUnitId) : undefined;
      const pb = b.parentUnitId ? unitMap.get(b.parentUnitId) : undefined;
      const xa = pa ? pa.x + pa.width / 2 : Number.MAX_SAFE_INTEGER;
      const xb = pb ? pb.x + pb.width / 2 : Number.MAX_SAFE_INTEGER;
      if (xa !== xb) return xa - xb;
      return a.primary.id.localeCompare(b.primary.id);
    });

    let cursorX = PAD_X;
    for (const u of rowUnits) {
      const parentUnit = u.parentUnitId ? unitMap.get(u.parentUnitId) : undefined;
      let desiredX = cursorX;
      if (parentUnit) {
        desiredX = Math.max(cursorX, parentUnit.x + parentUnit.width / 2 - u.width / 2);
      }
      u.x = desiredX;
      u.y = PAD_Y + rowIdx * LEVEL_GAP_Y;
      cursorX = u.x + u.width + UNIT_GAP_X;
    }
  });

  // Bottom-up pass: recenter parent units above their children without overlapping siblings
  for (let i = levelKeys.length - 2; i >= 0; i--) {
    const rowUnits = unitsByLevel.get(levelKeys[i]) || [];
    for (let j = 0; j < rowUnits.length; j++) {
      const u = rowUnits[j];
      const children = units.filter((c) => c.parentUnitId === u.unitId);
      if (children.length === 0) continue;
      const minChildX = Math.min(...children.map((c) => c.x));
      const maxChildRight = Math.max(...children.map((c) => c.x + c.width));
      const desiredCenter = (minChildX + maxChildRight) / 2;
      const targetX = desiredCenter - u.width / 2;
      const prevRight = j > 0 ? rowUnits[j - 1].x + rowUnits[j - 1].width + UNIT_GAP_X : PAD_X;
      const nextLeft =
        j < rowUnits.length - 1 ? rowUnits[j + 1].x - UNIT_GAP_X - u.width : Number.MAX_SAFE_INTEGER;
      u.x = Math.max(prevRight, Math.min(targetX, nextLeft));
    }
  }

  // Normalize horizontal padding so minimum x starts at PAD_X
  const minX = Math.min(...units.map((u) => u.x));
  const shiftX = PAD_X - minX;
  for (const u of units) {
    u.x += shiftX;
  }

  const maxRight = Math.max(...units.map((u) => u.x + u.width));
  const maxBottom = Math.max(...units.map((u) => u.y + NODE_HEIGHT));

  const nodes: PositionedNode[] = [];
  const nodePosMap = new Map<string, PositionedNode>();

  for (const u of units) {
    const primaryNode: PositionedNode = {
      member: u.primary,
      x: u.x,
      y: u.y,
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
      levelKey: u.levelKey,
      isSpouseInUnit: false,
      isCenter: u.primary.id === centerId,
    };
    nodes.push(primaryNode);
    nodePosMap.set(u.primary.id, primaryNode);

    if (u.spouse) {
      const spouseNode: PositionedNode = {
        member: u.spouse,
        x: u.x + NODE_WIDTH + SPOUSE_GAP,
        y: u.y,
        width: NODE_WIDTH,
        height: NODE_HEIGHT,
        levelKey: u.levelKey,
        isSpouseInUnit: true,
        isCenter: u.spouse.id === centerId,
      };
      nodes.push(spouseNode);
      nodePosMap.set(u.spouse.id, spouseNode);
    }
  }

  const edges: TreeEdge[] = [];

  // Marriage links
  for (const u of units) {
    if (!u.spouse) continue;
    const x1 = u.x + NODE_WIDTH;
    const x2 = u.x + NODE_WIDTH + SPOUSE_GAP;
    const y = u.y + NODE_HEIGHT / 2;
    edges.push({
      id: `marriage-${u.primary.id}-${u.spouse.id}`,
      type: 'marriage',
      path: `M ${x1} ${y} L ${x2} ${y}`,
      fromId: u.primary.id,
      toId: u.spouse.id,
    });
  }

  // Parent-child links
  for (const u of units) {
    if (!u.parentUnitId) continue;
    const pUnit = unitMap.get(u.parentUnitId);
    if (!pUnit) continue;

    // Anchor parent from midpoint between spouses if married, else bottom center of primary
    const px = pUnit.x + pUnit.width / 2;
    const py = pUnit.spouse ? pUnit.y + NODE_HEIGHT / 2 : pUnit.y + NODE_HEIGHT;

    // Target bloodline child inside child unit
    const bloodMember =
      (u.primary.fatherId && memberToUnit.get(u.primary.fatherId)?.unitId === pUnit.unitId) ||
      (u.primary.motherId && memberToUnit.get(u.primary.motherId)?.unitId === pUnit.unitId)
        ? u.primary
        : u.spouse || u.primary;

    const childNode = nodePosMap.get(bloodMember.id);
    if (!childNode) continue;

    const cx = childNode.x + NODE_WIDTH / 2;
    const cy = childNode.y;
    const midY = pUnit.y + NODE_HEIGHT + (LEVEL_GAP_Y - NODE_HEIGHT) / 2;

    edges.push({
      id: `lineage-${pUnit.unitId}-${childNode.member.id}`,
      type: 'parent-child',
      path: `M ${px} ${py} L ${px} ${midY} L ${cx} ${midY} L ${cx} ${cy}`,
      fromId: pUnit.primary.id,
      toId: childNode.member.id,
    });
  }

  const levels: LevelBanner[] = levelKeys.map((lk, idx) => ({
    levelKey: lk,
    label: levelLabel(lk),
    y: PAD_Y + idx * LEVEL_GAP_Y,
  }));

  return {
    nodes,
    edges,
    levels,
    width: Math.max(760, maxRight + 64),
    height: Math.max(360, maxBottom + PAD_Y),
  };
}

export function buildFullTreeLayout(members: Member[]): GraphLayoutResult {
  return layoutUnits(
    members,
    (m) => m.generation,
    (gen) => `第 ${gen} 世`
  );
}

const REL_LABELS: Record<number, string> = {
  [-3]: '上3辈 · 曾祖辈',
  [-2]: '上2辈 · 祖父母辈',
  [-1]: '上1辈 · 父母辈',
  [0]: '中心 · 本人及配偶',
  [1]: '下1辈 · 子女辈',
  [2]: '下2辈 · 孙辈',
  [3]: '下3辈 · 曾孙辈',
};

export function extractLocalLineageMembers(
  members: Member[],
  centerId: string,
  upLevels = 3,
  downLevels = 3
): { members: Member[]; relGenMap: Map<string, number> } {
  const memberMap = new Map(members.map((m) => [m.id, m]));
  const center = memberMap.get(centerId);
  if (!center) {
    return { members: [], relGenMap: new Map() };
  }

  const relGenMap = new Map<string, number>();
  relGenMap.set(center.id, 0);

  // Include center's spouse(s) at relative level 0
  for (const sid of center.spouseIds) {
    if (memberMap.has(sid) && !relGenMap.has(sid)) {
      relGenMap.set(sid, 0);
    }
  }

  // Traverse upward up to 3 generations (direct ancestors along fatherId & motherId)
  const upQueue: { id: string; depth: number }[] = [{ id: center.id, depth: 0 }];
  const visitedUp = new Set<string>([center.id]);

  while (upQueue.length > 0) {
    const current = upQueue.shift()!;
    if (current.depth >= upLevels) continue;
    const m = memberMap.get(current.id);
    if (!m) continue;

    for (const pid of [m.fatherId, m.motherId]) {
      if (!pid || !memberMap.has(pid) || visitedUp.has(pid)) continue;
      visitedUp.add(pid);
      relGenMap.set(pid, -(current.depth + 1));
      upQueue.push({ id: pid, depth: current.depth + 1 });
    }
  }

  // Traverse downward up to 3 generations (all descendants via fatherId / motherId)
  let frontier: string[] = [center.id, ...center.spouseIds.filter((sid) => memberMap.has(sid))];
  const visitedDown = new Set<string>(frontier);

  for (let d = 1; d <= downLevels; d++) {
    const frontierSet = new Set(frontier);
    const nextFrontier: string[] = [];

    for (const candidate of members) {
      if (visitedDown.has(candidate.id) || relGenMap.has(candidate.id)) continue;
      const isChild =
        (candidate.fatherId && frontierSet.has(candidate.fatherId)) ||
        (candidate.motherId && frontierSet.has(candidate.motherId));
      if (!isChild) continue;

      visitedDown.add(candidate.id);
      relGenMap.set(candidate.id, d);
      nextFrontier.push(candidate.id);

      // Include spouse of descendant at same relative generation so grandchildren connect cleanly
      for (const sid of candidate.spouseIds) {
        if (memberMap.has(sid) && !visitedDown.has(sid) && !relGenMap.has(sid)) {
          visitedDown.add(sid);
          relGenMap.set(sid, d);
          nextFrontier.push(sid);
        }
      }
    }

    frontier = nextFrontier;
    if (frontier.length === 0) break;
  }

  const subMembers = members.filter((m) => relGenMap.has(m.id));
  return { members: subMembers, relGenMap };
}

export function buildLocalLineageLayout(
  members: Member[],
  centerId: string,
  upLevels = 3,
  downLevels = 3
): GraphLayoutResult {
  const { members: subMembers, relGenMap } = extractLocalLineageMembers(
    members,
    centerId,
    upLevels,
    downLevels
  );

  return layoutUnits(
    subMembers,
    (m) => relGenMap.get(m.id) ?? 0,
    (rel) => REL_LABELS[rel] || `${rel > 0 ? `下${rel}辈` : `上${Math.abs(rel)}辈`}`,
    centerId
  );
}

export function getGenerationLabel(generation: number, generationOrder: string): string {
  const chars = Array.from(generationOrder.replace(/[\s,，、.。;；:：]/g, ''));
  const char = chars[generation - 1];
  return char ? `第${generation}世 · ${char}字辈` : `第${generation}世`;
}

export function wouldCreateLineageCycle(
  members: Member[],
  memberId: string,
  candidateParentId: string
): boolean {
  if (!candidateParentId) return false;
  if (candidateParentId === memberId) return true;

  // Walk downward from memberId to see if candidateParentId is a descendant
  const descendants = new Set<string>([memberId]);
  let added = true;
  while (added) {
    added = false;
    for (const m of members) {
      if (descendants.has(m.id)) continue;
      if (
        (m.fatherId && descendants.has(m.fatherId)) ||
        (m.motherId && descendants.has(m.motherId))
      ) {
        if (m.id === candidateParentId) return true;
        descendants.add(m.id);
        added = true;
      }
    }
  }
  return false;
}
