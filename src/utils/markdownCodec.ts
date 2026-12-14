import type {
  Announcement,
  FamilyData,
  Gender,
  Member,
  SurnameEntry,
  UserAccount,
  UserRole,
} from '../types/genealogy';

function normalizeNewlines(text: string): string {
  return text.replace(/\r\n/g, '\n');
}

function escapeCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

function unescapeCell(value: string): string {
  return value.replace(/\\\|/g, '|').trim();
}

function parseMdTableRows(markdown: string, headerFirstCol: string): string[][] {
  const lines = normalizeNewlines(markdown).split('\n');
  const rows: string[][] = [];
  let inTable = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line.startsWith('|')) {
      inTable = false;
      continue;
    }

    const cells = line
      .slice(1, line.endsWith('|') ? -1 : undefined)
      .split(/(?<!\\)\|/)
      .map(unescapeCell);

    if (cells.length < 2) continue;

    if (cells[0] === headerFirstCol || /^[-:\s]+$/.test(cells[0])) {
      inTable = true;
      continue;
    }

    if (!inTable) continue;
    rows.push(cells);
  }

  return rows;
}

export function parseUsersMd(markdown: string): UserAccount[] {
  return parseMdTableRows(markdown, 'username')
    .filter((cells) => cells.length >= 4 && (cells[0] || '').length > 0)
    .map((cells) => {
      const role: UserRole = cells[2] === 'admin' ? 'admin' : 'member';
      return {
        username: cells[0] || '',
        password: cells[1] || '',
        role,
        familyId: cells[3] || '',
        displayName: cells[4] || cells[0] || '',
        memberId: cells[5] || '-',
      };
    });
}

export function serializeUsersMd(users: UserAccount[]): string {
  const header = [
    '# 家谱系统用户与权限配置',
    '',
    '> 说明：本文件保存系统登录账号、密码、权限角色与所属家族标识。`role` 为 `admin` 时拥有全系统管理权限（`familyId` 为 `*`）；普通成员仅可查看所属家族数据。',
    '',
    '| username | password | role | familyId | displayName | memberId |',
    '| --- | --- | --- | --- | --- | --- |',
  ];

  const rows = users.map((u) =>
    `| ${escapeCell(u.username)} | ${escapeCell(u.password)} | ${escapeCell(u.role)} | ${escapeCell(u.familyId)} | ${escapeCell(u.displayName)} | ${escapeCell(u.memberId || '-')} |`
  );

  return [...header, ...rows, ''].join('\n');
}

export function parseSurnamesMd(markdown: string): SurnameEntry[] {
  return parseMdTableRows(markdown, 'id')
    .filter((cells) => cells.length >= 2 && (cells[0] || '').length > 0)
    .map((cells) => ({
      id: cells[0] || '',
      surname: cells[1] || '',
      pinyin: cells[2] || '',
      origin: cells[3] || '',
      commonHalls: cells[4] || '',
      defaultPoem: cells[5] || '',
      description: cells[6] || '',
    }));
}

export function serializeSurnamesMd(surnames: SurnameEntry[]): string {
  const header = [
    '# 姓氏与郡望字辈库配置',
    '',
    '> 说明：本文件保存系统维护的姓氏条目、郡望堂号、姓氏渊源与默认字辈排行，供新建或维护各家族宗谱时关联引用。',
    '',
    '| id | surname | pinyin | origin | commonHalls | defaultPoem | description |',
    '| --- | --- | --- | --- | --- | --- | --- |',
  ];

  const rows = surnames.map((s) =>
    `| ${escapeCell(s.id)} | ${escapeCell(s.surname)} | ${escapeCell(s.pinyin)} | ${escapeCell(s.origin)} | ${escapeCell(s.commonHalls)} | ${escapeCell(s.defaultPoem)} | ${escapeCell(s.description)} |`
  );

  return [...header, ...rows, ''].join('\n');
}

function parseMetaLines(lines: string[]): { meta: Record<string, string>; bodyLines: string[] } {
  const meta: Record<string, string> = {};
  const bodyLines: string[] = [];
  let readingMeta = true;

  for (const line of lines) {
    if (readingMeta) {
      const m = /^-\s*([a-zA-Z0-9_]+)\s*:\s*(.*)$/.exec(line.trim());
      if (m) {
        meta[m[1]] = m[2].trim();
        continue;
      }
      if (line.trim() === '' && Object.keys(meta).length > 0) {
        readingMeta = false;
        continue;
      }
      if (line.trim() !== '') {
        readingMeta = false;
      } else {
        continue;
      }
    }
    bodyLines.push(line);
  }

  return { meta, bodyLines };
}

export function parseFamilyMd(fallbackId: string, markdown: string): FamilyData {
  const text = normalizeNewlines(markdown);
  let body = text;
  const frontmatter: Record<string, string> = {};

  if (text.startsWith('---\n')) {
    const endIdx = text.indexOf('\n---\n', 4);
    if (endIdx !== -1) {
      const fmBlock = text.slice(4, endIdx);
      for (const fmLine of fmBlock.split('\n')) {
        const idx = fmLine.indexOf(':');
        if (idx > 0) {
          const k = fmLine.slice(0, idx).trim();
          const v = fmLine.slice(idx + 1).trim();
          frontmatter[k] = v;
        }
      }
      body = text.slice(endIdx + 5);
    }
  }

  const lines = body.split('\n');
  let currentSection: 'none' | 'intro' | 'announcements' | 'members' = 'none';
  const introLines: string[] = [];
  const annBlocks: { id: string; title: string; lines: string[] }[] = [];
  const memberBlocks: { id: string; name: string; lines: string[] }[] = [];

  let activeItem: { id: string; heading: string; lines: string[] } | null = null;
  let activeType: 'ann' | 'member' | null = null;

  const flushActive = () => {
    if (!activeItem || !activeType) return;
    if (activeType === 'ann') {
      annBlocks.push({ id: activeItem.id, title: activeItem.heading, lines: activeItem.lines });
    } else {
      memberBlocks.push({ id: activeItem.id, name: activeItem.heading, lines: activeItem.lines });
    }
    activeItem = null;
    activeType = null;
  };

  for (const line of lines) {
    const h2 = /^##\s+(.+)$/.exec(line.trim());
    if (h2) {
      flushActive();
      const heading = h2[1].trim();
      if (heading.includes('简介')) currentSection = 'intro';
      else if (heading.includes('公告')) currentSection = 'announcements';
      else if (heading.includes('成员')) currentSection = 'members';
      else currentSection = 'none';
      continue;
    }

    if (currentSection === 'intro') {
      introLines.push(line);
      continue;
    }

    if (currentSection === 'announcements' || currentSection === 'members') {
      const h3 = /^###\s+\[([^\]]+)\]\s*(.+)$/.exec(line.trim());
      if (h3) {
        flushActive();
        activeItem = { id: h3[1].trim(), heading: h3[2].trim(), lines: [] };
        activeType = currentSection === 'announcements' ? 'ann' : 'member';
        continue;
      }
      if (activeItem) {
        activeItem.lines.push(line);
      }
    }
  }
  flushActive();

  const announcements: Announcement[] = annBlocks.map((b) => {
    const { meta, bodyLines } = parseMetaLines(b.lines);
    return {
      id: b.id,
      title: b.title,
      date: meta.date || '',
      author: meta.author || '',
      pinned: meta.pinned === 'true',
      image: meta.image || '',
      content: bodyLines.join('\n').trim(),
    };
  });

  const members: Member[] = memberBlocks.map((b) => {
    const { meta } = parseMetaLines(b.lines);
    const gender: Gender = meta.gender === 'female' ? 'female' : 'male';
    const generation = Math.max(1, Number.parseInt(meta.generation || '1', 10) || 1);
    const spouseIds = (meta.spouseIds || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    return {
      id: b.id,
      name: b.name,
      gender,
      generation,
      generationName: meta.generationName || `第${generation}世`,
      fatherId: meta.fatherId || '',
      motherId: meta.motherId || '',
      spouseIds,
      birthDate: meta.birthDate || '',
      deathDate: meta.deathDate || '',
      avatar: meta.avatar || '',
      summary: meta.summary || '',
      bio: meta.bio || '',
    };
  });

  return {
    id: frontmatter.id || fallbackId,
    name: frontmatter.name || `${fallbackId}家族宗亲谱`,
    surname: frontmatter.surname || '',
    ancestralHall: frontmatter.ancestralHall || '',
    generationOrder: frontmatter.generationOrder || '',
    motto: frontmatter.motto || '',
    updatedAt: frontmatter.updatedAt || new Date().toISOString().slice(0, 10),
    intro: introLines.join('\n').trim(),
    announcements,
    members,
  };
}

function cleanInline(value?: string): string {
  return (value ?? '').replace(/\r?\n/g, ' ').trim();
}

export function serializeFamilyMd(family: FamilyData): string {
  const updatedAt = family.updatedAt || new Date().toISOString().slice(0, 10);
  const out: string[] = [
    '---',
    `id: ${cleanInline(family.id)}`,
    `name: ${cleanInline(family.name)}`,
    `surname: ${cleanInline(family.surname)}`,
    `ancestralHall: ${cleanInline(family.ancestralHall)}`,
    `generationOrder: ${cleanInline(family.generationOrder)}`,
    `motto: ${cleanInline(family.motto)}`,
    `updatedAt: ${cleanInline(updatedAt)}`,
    '---',
    '',
    `# ${cleanInline(family.name)}`,
    '',
    '## 家族简介',
    family.intro.trim() || '暂无家族简介。',
    '',
    '## 家族公告',
    '',
  ];

  for (const ann of family.announcements) {
    out.push(`### [${cleanInline(ann.id)}] ${cleanInline(ann.title)}`);
    out.push(`- date: ${cleanInline(ann.date)}`);
    out.push(`- author: ${cleanInline(ann.author)}`);
    out.push(`- pinned: ${ann.pinned ? 'true' : 'false'}`);
    out.push(`- image: ${cleanInline(ann.image)}`);
    out.push('');
    out.push(ann.content.trim() || '');
    out.push('');
  }

  out.push('## 家族成员');
  out.push('');

  const sortedMembers = [...family.members].sort((a, b) => a.generation - b.generation);
  for (const m of sortedMembers) {
    out.push(`### [${cleanInline(m.id)}] ${cleanInline(m.name)}`);
    out.push(`- gender: ${m.gender}`);
    out.push(`- generation: ${m.generation}`);
    out.push(`- generationName: ${cleanInline(m.generationName)}`);
    out.push(`- fatherId: ${cleanInline(m.fatherId)}`);
    out.push(`- motherId: ${cleanInline(m.motherId)}`);
    out.push(`- spouseIds: ${m.spouseIds.map(cleanInline).filter(Boolean).join(', ')}`);
    out.push(`- birthDate: ${cleanInline(m.birthDate)}`);
    out.push(`- deathDate: ${cleanInline(m.deathDate)}`);
    out.push(`- avatar: ${cleanInline(m.avatar)}`);
    out.push(`- summary: ${cleanInline(m.summary)}`);
    out.push(`- bio: ${cleanInline(m.bio)}`);
    out.push('');
  }

  return out.join('\n');
}
