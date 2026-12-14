import { describe, expect, it } from 'vitest';
import {
  parseFamilyMd,
  parseUsersMd,
  serializeFamilyMd,
  serializeUsersMd,
} from '../markdownCodec';
import type { FamilyData, UserAccount } from '../../types/genealogy';

describe('markdownCodec', () => {
  it('round-trips users.md including admin/admin@123 and escaped pipes', () => {
    const sampleUsers: UserAccount[] = [
      {
        username: 'admin',
        password: 'admin@123',
        role: 'admin',
        familyId: '*',
        displayName: '系统管理员',
        memberId: '-',
      },
      {
        username: 'zhang_wei',
        password: 'pass|word',
        role: 'member',
        familyId: 'zhang',
        displayName: '张伟',
        memberId: 'zhang-g4-1',
      },
    ];

    const md = serializeUsersMd(sampleUsers);
    const parsed = parseUsersMd(md);

    expect(parsed).toEqual(sampleUsers);
  });

  it('round-trips family.md with CRLF line endings, announcements, and members', () => {
    const family: FamilyData = {
      id: 'testfam',
      name: '测试宗亲谱',
      surname: '张',
      ancestralHall: '测试堂',
      generationOrder: '德承明伟崇',
      motto: '诚实守信',
      updatedAt: '2026-12-13',
      intro: '这是家族简介第一行。\n这是第二行。',
      announcements: [
        {
          id: 'ann-1',
          title: '年度祭祖',
          date: '2026-12-01',
          author: '管理员',
          pinned: true,
          image: 'images/testfam/banner.png',
          content: '请各位宗亲按时参加。',
        },
      ],
      members: [
        {
          id: 'm1',
          name: '张一',
          gender: 'male',
          generation: 1,
          generationName: '第1世',
          fatherId: '',
          motherId: '',
          spouseIds: ['m2'],
          birthDate: '1920-01-01',
          deathDate: '1990-02-02',
          avatar: 'images/testfam/m1.png',
          summary: '始祖',
          bio: '生平事迹记录。',
        },
        {
          id: 'm2',
          name: '李二',
          gender: 'female',
          generation: 1,
          generationName: '第1世配偶',
          fatherId: '',
          motherId: '',
          spouseIds: ['m1'],
          birthDate: '1922-03-03',
          deathDate: '',
          avatar: '',
          summary: '始祖母',
          bio: '',
        },
      ],
    };

    const crlfMd = serializeFamilyMd(family).replace(/\n/g, '\r\n');
    const parsed = parseFamilyMd('fallback', crlfMd);

    expect(parsed.id).toBe('testfam');
    expect(parsed.name).toBe('测试宗亲谱');
    expect(parsed.surname).toBe('张');
    expect(parsed.ancestralHall).toBe('测试堂');
    expect(parsed.generationOrder).toBe('德承明伟崇');
    expect(parsed.intro).toBe('这是家族简介第一行。\n这是第二行。');
    expect(parsed.announcements).toEqual(family.announcements);
    expect(parsed.members).toEqual(family.members);
  });
});
