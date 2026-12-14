import React, { useMemo, useState } from 'react';
import {
  FolderOpen,
  Megaphone,
  Plus,
  Pencil,
  Trash2,
  Upload,
  Users,
  Layers,
  Shield,
  Pin,
  X,
  Search,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Announcement, FamilyData, Gender, Member, UserAccount, UserRole } from '../types/genealogy';
import { resolveAssetUrl } from '../utils/apiClient';

type AdminSubTab = 'members' | 'announcements' | 'families' | 'users';

export const AdminPanel: React.FC = () => {
  const {
    currentUser,
    storageConfig,
    activeFamily,
    families,
    users,
    setActiveFamilyId,
    saveFamily,
    createFamily,
    removeFamily,
    saveUsers,
    uploadFamilyImage,
    pushToast,
  } = useApp();

  const [subTab, setSubTab] = useState<AdminSubTab>('members');
  const [memberQuery, setMemberQuery] = useState('');

  // Member modal state
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [memberForm, setMemberForm] = useState<Member>({
    id: '',
    name: '',
    gender: 'male',
    generation: 1,
    generationName: '',
    fatherId: '',
    motherId: '',
    spouseIds: [],
    birthDate: '',
    deathDate: '',
    avatar: '',
    summary: '',
    bio: '',
  });
  const [uploadingMemberImg, setUploadingMemberImg] = useState(false);

  // Announcement modal state
  const [annModalOpen, setAnnModalOpen] = useState(false);
  const [editingAnnId, setEditingAnnId] = useState<string | null>(null);
  const [annForm, setAnnForm] = useState<Announcement>({
    id: '',
    title: '',
    date: new Date().toISOString().slice(0, 10),
    author: '',
    pinned: false,
    image: '',
    content: '',
  });
  const [uploadingAnnImg, setUploadingAnnImg] = useState(false);

  // Family modal state
  const [familyModalOpen, setFamilyModalOpen] = useState(false);
  const [editingFamilyMode, setEditingFamilyMode] = useState<'create' | 'edit'>('create');
  const [familyForm, setFamilyForm] = useState({
    id: '',
    name: '',
    surname: '',
    ancestralHall: '',
    generationOrder: '',
    motto: '',
    intro: '',
  });

  // User modal state
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUsername, setEditingUsername] = useState<string | null>(null);
  const [userForm, setUserForm] = useState<UserAccount>({
    username: '',
    password: '',
    role: 'member',
    familyId: activeFamily?.id || families[0]?.id || '',
    displayName: '',
    memberId: '-',
  });

  const memberMap = useMemo(
    () => new Map((activeFamily?.members || []).map((m) => [m.id, m])),
    [activeFamily?.members]
  );

  const filteredMembers = useMemo(() => {
    if (!activeFamily) return [];
    const q = memberQuery.trim().toLowerCase();
    const list = [...activeFamily.members].sort((a, b) => a.generation - b.generation);
    if (!q) return list;
    return list.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.generationName.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q)
    );
  }, [activeFamily, memberQuery]);

  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <div className="max-w-4xl mx-auto py-16 text-center text-[#7c2d23]">
        权限不足：仅管理员（admin）可访问系统管理面板。
      </div>
    );
  }

  // ---------- Member Handlers ----------
  const openCreateMember = () => {
    if (!activeFamily) return;
    const nextId = `${activeFamily.id}-m-${Date.now().toString(36)}`;
    setEditingMemberId(null);
    setMemberForm({
      id: nextId,
      name: '',
      gender: 'male',
      generation: 1,
      generationName: '第1世',
      fatherId: '',
      motherId: '',
      spouseIds: [],
      birthDate: '',
      deathDate: '',
      avatar: '',
      summary: '',
      bio: '',
    });
    setMemberModalOpen(true);
  };

  const openEditMember = (m: Member) => {
    setEditingMemberId(m.id);
    setMemberForm({ ...m, spouseIds: [...m.spouseIds] });
    setMemberModalOpen(true);
  };

  const handleMemberAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeFamily) return;
    setUploadingMemberImg(true);
    try {
      const relPath = await uploadFamilyImage(activeFamily.id, file, memberForm.id || 'avatar');
      setMemberForm((prev) => ({ ...prev, avatar: relPath }));
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : '图片上传失败');
    } finally {
      setUploadingMemberImg(false);
    }
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFamily) return;
    if (!memberForm.name.trim()) {
      pushToast('error', '请填写成员姓名');
      return;
    }

    const cleanMember: Member = {
      ...memberForm,
      name: memberForm.name.trim(),
      generation: Math.max(1, Number(memberForm.generation) || 1),
      generationName: memberForm.generationName.trim() || `第${memberForm.generation}世`,
      spouseIds: memberForm.spouseIds.filter((sid) => sid && sid !== memberForm.id),
    };

    const existingList = activeFamily.members;
    let nextMembers = editingMemberId
      ? existingList.map((m) => (m.id === editingMemberId ? cleanMember : m))
      : [...existingList, cleanMember];

    // Sync bidirectional spouse relationship
    nextMembers = nextMembers.map((m) => {
      if (m.id === cleanMember.id) return m;
      const shouldBeSpouse = cleanMember.spouseIds.includes(m.id);
      const currentlyHas = m.spouseIds.includes(cleanMember.id);
      if (shouldBeSpouse && !currentlyHas) {
        return { ...m, spouseIds: [...m.spouseIds, cleanMember.id] };
      }
      if (!shouldBeSpouse && currentlyHas) {
        return { ...m, spouseIds: m.spouseIds.filter((sid) => sid !== cleanMember.id) };
      }
      return m;
    });

    await saveFamily(
      { ...activeFamily, members: nextMembers },
      editingMemberId
        ? `已更新成员「${cleanMember.name}」并写入 ${activeFamily.id}.md`
        : `已新增成员「${cleanMember.name}」并写入 ${activeFamily.id}.md`
    );
    setMemberModalOpen(false);
  };

  const handleDeleteMember = async (m: Member) => {
    if (!activeFamily) return;
    if (!window.confirm(`确定要从「${activeFamily.name}」中删除成员「${m.name}」吗？`)) return;

    const nextMembers = activeFamily.members
      .filter((item) => item.id !== m.id)
      .map((item) => ({
        ...item,
        fatherId: item.fatherId === m.id ? '' : item.fatherId,
        motherId: item.motherId === m.id ? '' : item.motherId,
        spouseIds: item.spouseIds.filter((sid) => sid !== m.id),
      }));

    await saveFamily(
      { ...activeFamily, members: nextMembers },
      `已删除成员「${m.name}」并更新 ${activeFamily.id}.md`
    );
  };

  // ---------- Announcement Handlers ----------
  const openCreateAnn = () => {
    if (!activeFamily) return;
    setEditingAnnId(null);
    setAnnForm({
      id: `ann-${Date.now().toString(36)}`,
      title: '',
      date: new Date().toISOString().slice(0, 10),
      author: currentUser.displayName || currentUser.username,
      pinned: false,
      image: '',
      content: '',
    });
    setAnnModalOpen(true);
  };

  const openEditAnn = (ann: Announcement) => {
    setEditingAnnId(ann.id);
    setAnnForm({ ...ann });
    setAnnModalOpen(true);
  };

  const handleAnnImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeFamily) return;
    setUploadingAnnImg(true);
    try {
      const relPath = await uploadFamilyImage(activeFamily.id, file, annForm.id || 'ann');
      setAnnForm((prev) => ({ ...prev, image: relPath }));
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : '公告图片上传失败');
    } finally {
      setUploadingAnnImg(false);
    }
  };

  const handleSaveAnn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFamily) return;
    if (!annForm.title.trim()) {
      pushToast('error', '请填写公告标题');
      return;
    }

    const nextAnns = editingAnnId
      ? activeFamily.announcements.map((a) => (a.id === editingAnnId ? annForm : a))
      : [annForm, ...activeFamily.announcements];

    await saveFamily(
      { ...activeFamily, announcements: nextAnns },
      editingAnnId ? '公告已更新并写入家族 .md' : '新公告已发布并写入家族 .md'
    );
    setAnnModalOpen(false);
  };

  const handleDeleteAnn = async (ann: Announcement) => {
    if (!activeFamily) return;
    if (!window.confirm(`确定删除公告「${ann.title}」吗？`)) return;
    const nextAnns = activeFamily.announcements.filter((a) => a.id !== ann.id);
    await saveFamily({ ...activeFamily, announcements: nextAnns }, '已删除公告并更新家族 .md');
  };

  // ---------- Family Handlers ----------
  const openCreateFamily = () => {
    setEditingFamilyMode('create');
    setFamilyForm({
      id: '',
      name: '',
      surname: '',
      ancestralHall: '',
      generationOrder: '',
      motto: '',
      intro: '',
    });
    setFamilyModalOpen(true);
  };

  const openEditFamily = (fam: FamilyData) => {
    setEditingFamilyMode('edit');
    setFamilyForm({
      id: fam.id,
      name: fam.name,
      surname: fam.surname || '',
      ancestralHall: fam.ancestralHall,
      generationOrder: fam.generationOrder || '',
      motto: fam.motto,
      intro: fam.intro,
    });
    setFamilyModalOpen(true);
  };

  const handleSaveFamilyMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = familyForm.id.trim();
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(id)) {
      pushToast('error', '家族文件标识仅支持英文字母、数字、下划线或短横线（如 wang_family）');
      return;
    }
    if (!familyForm.name.trim()) {
      pushToast('error', '请填写家族名称');
      return;
    }

    if (editingFamilyMode === 'create') {
      if (families.some((f) => f.id === id)) {
        pushToast('error', `家族文件 ${id}.md 已存在`);
        return;
      }
      const newFamily: FamilyData = {
        id,
        name: familyForm.name.trim(),
        surname: familyForm.surname.trim(),
        ancestralHall: familyForm.ancestralHall.trim(),
        generationOrder: familyForm.generationOrder.trim(),
        motto: familyForm.motto.trim(),
        updatedAt: new Date().toISOString().slice(0, 10),
        intro: familyForm.intro.trim() || `${familyForm.name.trim()}电子宗谱档案。`,
        announcements: [
          {
            id: `ann-${id}-001`,
            title: `${familyForm.name.trim()}电子家谱正式启用`,
            date: new Date().toISOString().slice(0, 10),
            author: currentUser.displayName || '管理员',
            pinned: true,
            image: '',
            content: `欢迎各位宗亲访问${familyForm.name.trim()}！本家族数据独立保存于 data/families/${id}.md。`,
          },
        ],
        members: [
          {
            id: `${id}-g1-1`,
            name: '始祖（示例）',
            gender: 'male',
            generation: 1,
            generationName: '第1世',
            fatherId: '',
            motherId: '',
            spouseIds: [],
            birthDate: '',
            deathDate: '',
            avatar: '',
            summary: '新建家族初始始祖占位节点，可在成员管理中编辑完善。',
            bio: '',
          },
        ],
      };
      await createFamily(newFamily);
    } else {
      const target = families.find((f) => f.id === id);
      if (!target) return;
      await saveFamily(
        {
          ...target,
          name: familyForm.name.trim(),
          surname: familyForm.surname.trim(),
          ancestralHall: familyForm.ancestralHall.trim(),
          generationOrder: familyForm.generationOrder.trim(),
          motto: familyForm.motto.trim(),
          intro: familyForm.intro.trim(),
        },
        `已更新家族信息并写入 ${id}.md`
      );
    }
    setFamilyModalOpen(false);
  };

  const handleDeleteFamily = async (fam: FamilyData) => {
    if (families.length <= 1) {
      pushToast('error', '系统至少需保留一个家族档案');
      return;
    }
    if (!window.confirm(`确定删除家族「${fam.name}」（文件 ${fam.id}.md）吗？此操作不可撤销。`)) {
      return;
    }
    await removeFamily(fam.id);
  };

  // ---------- User Account Handlers ----------
  const openCreateUser = () => {
    setEditingUsername(null);
    setUserForm({
      username: '',
      password: '',
      role: 'member',
      familyId: activeFamily?.id || families[0]?.id || '',
      displayName: '',
      memberId: '-',
    });
    setUserModalOpen(true);
  };

  const openEditUser = (u: UserAccount) => {
    setEditingUsername(u.username);
    setUserForm({ ...u });
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const uname = userForm.username.trim();
    if (!uname || !userForm.password) {
      pushToast('error', '请填写登录账号和密码');
      return;
    }
    if (!editingUsername && users.some((u) => u.username === uname)) {
      pushToast('error', `账号「${uname}」已存在`);
      return;
    }
    const cleanUser: UserAccount = {
      ...userForm,
      username: uname,
      role: uname === 'admin' ? 'admin' : userForm.role,
      familyId: userForm.role === 'admin' || uname === 'admin' ? '*' : userForm.familyId,
      displayName: userForm.displayName.trim() || uname,
      memberId: userForm.memberId.trim() || '-',
    };

    const nextUsers = editingUsername
      ? users.map((u) => (u.username === editingUsername ? cleanUser : u))
      : [...users, cleanUser];

    await saveUsers(nextUsers);
    setUserModalOpen(false);
  };

  const handleDeleteUser = async (u: UserAccount) => {
    if (u.username === 'admin') {
      pushToast('error', '内置超级管理员 admin 不可删除');
      return;
    }
    if (!window.confirm(`确定删除用户「${u.username}」吗？`)) return;
    await saveUsers(
      users.filter((item) => item.username !== u.username),
      `已从 users.md 移除账号「${u.username}」`
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Storage Info Banner */}
      <div className="rounded-2xl bg-[#fffdf9] border border-[#e3d3bc] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-bold text-[#6f221b]">
            <FolderOpen className="w-4 h-4" />
            <span>本地 Markdown 与图片持久化目录已连接</span>
          </div>
          <p className="text-xs text-[#6e5d4f]">
            权限文件：<code className="bg-[#f4ece0] px-1.5 py-0.5 rounded">{storageConfig?.usersFile || 'data/users.md'}</code>
            {' · '}家族目录：<code className="bg-[#f4ece0] px-1.5 py-0.5 rounded">{storageConfig?.familiesDir || 'data/families'}</code>
            {' · '}图片目录：<code className="bg-[#f4ece0] px-1.5 py-0.5 rounded">{storageConfig?.imagesDir || 'data/images'}</code>
          </p>
        </div>

        {/* Sub-tab Switcher */}
        <div className="flex flex-wrap gap-1.5 bg-[#f3eadc] p-1 rounded-xl border border-[#e3d3bc]">
          {[
            { key: 'members', label: '家族成员', icon: <Users className="w-3.5 h-3.5" /> },
            { key: 'announcements', label: '家族公告', icon: <Megaphone className="w-3.5 h-3.5" /> },
            { key: 'families', label: '多家族管理', icon: <Layers className="w-3.5 h-3.5" /> },
            { key: 'users', label: '账号权限', icon: <Shield className="w-3.5 h-3.5" /> },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSubTab(tab.key as AdminSubTab)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                subTab === tab.key
                  ? 'bg-[#7c2d23] text-white'
                  : 'text-[#5b493a] hover:bg-[#eadcc8]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 1. Members CRUD */}
      {subTab === 'members' && activeFamily && (
        <section className="rounded-2xl bg-[#fffdf9] border border-[#e5d7c3] p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#2c221b]">
                {activeFamily.name} · 成员增删改查（共 {activeFamily.members.length} 人）
              </h3>
              <p className="text-xs text-[#7b6a5b]">
                保存后自动写入 data/families/{activeFamily.id}.md，上传头像自动保存至 data/images/{activeFamily.id}/
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8c7763] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={memberQuery}
                  onChange={(e) => setMemberQuery(e.target.value)}
                  placeholder="筛选成员姓名或辈分..."
                  className="pl-8 pr-3 py-1.5 rounded-lg border border-[#dfd0ba] bg-white text-xs w-48"
                />
              </div>
              <button
                type="button"
                onClick={openCreateMember}
                className="flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#7c2d23] hover:bg-[#66221a] text-white text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>新增成员</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#eadcc8] text-[#7b6a5b] bg-[#faf5ec]">
                  <th className="py-2.5 px-3">成员</th>
                  <th className="py-2.5 px-3">世系辈分</th>
                  <th className="py-2.5 px-3">性别</th>
                  <th className="py-2.5 px-3">父母</th>
                  <th className="py-2.5 px-3">配偶</th>
                  <th className="py-2.5 px-3">生卒年份</th>
                  <th className="py-2.5 px-3 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1e7d8]">
                {filteredMembers.map((m) => (
                  <tr key={m.id} className="hover:bg-[#fcf8f1]">
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2.5">
                        {m.avatar ? (
                          <img
                            src={resolveAssetUrl(m.avatar)}
                            alt={m.name}
                            className="w-8 h-8 rounded-lg object-cover border border-[#e4d5c0]"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-lg bg-[#efe3cf] flex items-center justify-center font-bold text-[#7c2d23]">
                            {m.name.slice(0, 1)}
                          </div>
                        )}
                        <div>
                          <div className="font-semibold text-[#2c221b]">{m.name}</div>
                          <div className="text-[11px] text-[#8c7763]">{m.id}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-[#7c2d23] font-medium">
                      {m.generationName || `第${m.generation}世`}
                    </td>
                    <td className="py-2.5 px-3">{m.gender === 'male' ? '男' : '女'}</td>
                    <td className="py-2.5 px-3 text-[#5b493a]">
                      {[
                        m.fatherId ? memberMap.get(m.fatherId)?.name || m.fatherId : '',
                        m.motherId ? memberMap.get(m.motherId)?.name || m.motherId : '',
                      ]
                        .filter(Boolean)
                        .join(' / ') || '-'}
                    </td>
                    <td className="py-2.5 px-3 text-[#5b493a]">
                      {m.spouseIds.map((sid) => memberMap.get(sid)?.name || sid).join('、') || '-'}
                    </td>
                    <td className="py-2.5 px-3 text-[#6e5d4f]">
                      {m.birthDate || '?'} ~ {m.deathDate || '健在'}
                    </td>
                    <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditMember(m)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#decbb2] hover:bg-[#f4eae0] text-[#4a3b2f] cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        编辑
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMember(m)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-red-200 hover:bg-red-50 text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        删除
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 2. Announcements CRUD */}
      {subTab === 'announcements' && activeFamily && (
        <section className="rounded-2xl bg-[#fffdf9] border border-[#e5d7c3] p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#2c221b]">
                {activeFamily.name} · 家族公告管理
              </h3>
              <p className="text-xs text-[#7b6a5b]">
                公告将展示在对应家族首页轮播中，配图保存至 data/images/{activeFamily.id}/
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateAnn}
              className="flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#7c2d23] hover:bg-[#66221a] text-white text-xs font-medium cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>发布新公告</span>
            </button>
          </div>

          <div className="space-y-3">
            {activeFamily.announcements.map((ann) => (
              <div
                key={ann.id}
                className="rounded-xl border border-[#e6d7c3] bg-[#fcf9f3] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  {ann.image && (
                    <img
                      src={resolveAssetUrl(ann.image)}
                      alt={ann.title}
                      className="w-24 h-16 rounded-lg object-cover border border-[#dfd0ba] shrink-0"
                    />
                  )}
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {ann.pinned && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded-full bg-[#fdf1e0] text-[#9b5b15] font-medium">
                          <Pin className="w-3 h-3" /> 置顶
                        </span>
                      )}
                      <h4 className="font-bold text-sm text-[#2c221b]">{ann.title}</h4>
                    </div>
                    <p className="text-xs text-[#6e5d4f] line-clamp-2">{ann.content}</p>
                    <p className="text-[11px] text-[#8c7763]">
                      {ann.date} · 发布人：{ann.author || '管理员'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditAnn(ann)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#decbb2] hover:bg-[#f4eae0] text-xs cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" /> 编辑
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteAnn(ann)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-xs cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> 删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Multi-Family Management */}
      {subTab === 'families' && (
        <section className="rounded-2xl bg-[#fffdf9] border border-[#e5d7c3] p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#2c221b]">多家族档案管理（一家族一 .md）</h3>
              <p className="text-xs text-[#7b6a5b]">
                每个家族在 data/families/ 下拥有独立 .md 文件与独立的图片子目录
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateFamily}
              className="flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#7c2d23] hover:bg-[#66221a] text-white text-xs font-medium cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新建家族 (.md)</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {families.map((fam) => {
              const isSelected = fam.id === activeFamily?.id;
              return (
                <div
                  key={fam.id}
                  className={`rounded-xl border p-4 space-y-3 ${
                    isSelected
                      ? 'border-[#7c2d23] bg-[#fdf9f2]'
                      : 'border-[#e6d7c3] bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-base text-[#2c221b] font-heritage">
                          {fam.name}
                        </h4>
                        <span className="text-[11px] px-2 py-0.5 rounded bg-[#f4ece0] text-[#7c2d23]">
                          {fam.id}.md
                        </span>
                      </div>
                      <p className="text-xs text-[#7b6a5b] mt-0.5">
                        堂号：{fam.ancestralHall || '未设'} · 成员 {fam.members.length} 人 · 公告{' '}
                        {fam.announcements.length} 条
                      </p>
                    </div>
                    {isSelected && (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#7c2d23] text-white">
                        当前激活
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#5b493a] line-clamp-2">{fam.intro}</p>
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#f2e8da]">
                    <button
                      type="button"
                      onClick={() => setActiveFamilyId(fam.id)}
                      className="px-2.5 py-1 rounded-md bg-[#f3eadc] hover:bg-[#e6d7c0] text-xs font-medium text-[#4a3b2f] cursor-pointer"
                    >
                      切换到此家族
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditFamily(fam)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#decbb2] hover:bg-[#f4eae0] text-xs cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" /> 编辑简介
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteFamily(fam)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-red-200 hover:bg-red-50 text-red-700 text-xs cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" /> 删除
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. User Account Management */}
      {subTab === 'users' && (
        <section className="rounded-2xl bg-[#fffdf9] border border-[#e5d7c3] p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#2c221b]">账号与权限配置（data/users.md）</h3>
              <p className="text-xs text-[#7b6a5b]">
                管理各家族成员登录账号、密码及所属家族绑定关系
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateUser}
              className="flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#7c2d23] hover:bg-[#66221a] text-white text-xs font-medium cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新增用户账号</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#eadcc8] text-[#7b6a5b] bg-[#faf5ec]">
                  <th className="py-2.5 px-3">登录账号</th>
                  <th className="py-2.5 px-3">密码</th>
                  <th className="py-2.5 px-3">角色权限</th>
                  <th className="py-2.5 px-3">所属家族</th>
                  <th className="py-2.5 px-3">显示姓名</th>
                  <th className="py-2.5 px-3 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1e7d8]">
                {users.map((u) => (
                  <tr key={u.username} className="hover:bg-[#fcf8f1]">
                    <td className="py-2.5 px-3 font-semibold text-[#2c221b]">{u.username}</td>
                    <td className="py-2.5 px-3 font-mono text-[#6e5d4f]">{u.password}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                          u.role === 'admin'
                            ? 'bg-[#7c2d23] text-white'
                            : 'bg-[#f3eadc] text-[#5b493a]'
                        }`}
                      >
                        {u.role === 'admin' ? '管理员 (全部权限)' : '家族成员'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      {u.familyId === '*'
                        ? '全部家族 (*)'
                        : families.find((f) => f.id === u.familyId)?.name || u.familyId}
                    </td>
                    <td className="py-2.5 px-3">{u.displayName}</td>
                    <td className="py-2.5 px-3 text-right space-x-1.5">
                      <button
                        type="button"
                        onClick={() => openEditUser(u)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#decbb2] hover:bg-[#f4eae0] cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" /> 编辑
                      </button>
                      {u.username !== 'admin' && (
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-red-200 hover:bg-red-50 text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" /> 删除
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ---------- Modals ---------- */}
      {/* Member Edit/Create Modal */}
      {memberModalOpen && activeFamily && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-[#fffdf9] border border-[#decbb2] rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-3.5 bg-[#7c2d23] text-white flex items-center justify-between">
              <h4 className="font-bold text-sm">
                {editingMemberId ? `编辑成员：${memberForm.name}` : '新增家族成员'}
              </h4>
              <button type="button" onClick={() => setMemberModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveMember} className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-medium mb-1">姓名 *</label>
                  <input
                    required
                    type="text"
                    value={memberForm.name}
                    onChange={(e) => setMemberForm((p) => ({ ...p, name: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">性别</label>
                  <select
                    value={memberForm.gender}
                    onChange={(e) =>
                      setMemberForm((p) => ({ ...p, gender: e.target.value as Gender }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                  >
                    <option value="male">男</option>
                    <option value="female">女</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">所属世代（数字）</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={memberForm.generation}
                    onChange={(e) =>
                      setMemberForm((p) => ({
                        ...p,
                        generation: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">字辈/称谓标签</label>
                  <input
                    type="text"
                    placeholder="如：第4世 · 伟字辈"
                    value={memberForm.generationName}
                    onChange={(e) =>
                      setMemberForm((p) => ({ ...p, generationName: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">父亲</label>
                  <select
                    value={memberForm.fatherId}
                    onChange={(e) => setMemberForm((p) => ({ ...p, fatherId: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                  >
                    <option value="">（无 / 未录入）</option>
                    {activeFamily.members
                      .filter((m) => m.id !== memberForm.id && m.gender === 'male')
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}（第{m.generation}世）
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">母亲</label>
                  <select
                    value={memberForm.motherId}
                    onChange={(e) => setMemberForm((p) => ({ ...p, motherId: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                  >
                    <option value="">（无 / 未录入）</option>
                    {activeFamily.members
                      .filter((m) => m.id !== memberForm.id && m.gender === 'female')
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}（第{m.generation}世）
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">配偶</label>
                  <select
                    value={memberForm.spouseIds[0] || ''}
                    onChange={(e) =>
                      setMemberForm((p) => ({
                        ...p,
                        spouseIds: e.target.value ? [e.target.value] : [],
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                  >
                    <option value="">（无 / 未录入）</option>
                    {activeFamily.members
                      .filter((m) => m.id !== memberForm.id)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}（第{m.generation}世）
                        </option>
                      ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-medium mb-1">出生日期</label>
                    <input
                      type="text"
                      placeholder="YYYY-MM-DD"
                      value={memberForm.birthDate}
                      onChange={(e) => setMemberForm((p) => ({ ...p, birthDate: e.target.value }))}
                      className="w-full px-2.5 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">辞世日期（健在留空）</label>
                    <input
                      type="text"
                      placeholder="留空表示健在"
                      value={memberForm.deathDate}
                      onChange={(e) => setMemberForm((p) => ({ ...p, deathDate: e.target.value }))}
                      className="w-full px-2.5 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Portrait Upload to designated directory */}
              <div className="p-3 rounded-xl bg-[#faf5ec] border border-[#e6d7c3] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {memberForm.avatar ? (
                    <img
                      src={resolveAssetUrl(memberForm.avatar)}
                      alt="头像预览"
                      className="w-12 h-12 rounded-xl object-cover border border-[#decbb2]"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-[#efe3cf] flex items-center justify-center text-[#7c2d23]">
                      无图
                    </div>
                  )}
                  <div>
                    <div className="font-medium text-[#2c221b]">成员头像（保存至指定图片目录）</div>
                    <div className="text-[11px] text-[#7b6a5b]">
                      当前路径：{memberForm.avatar || '未上传'}
                    </div>
                  </div>
                </div>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#decbb2] hover:bg-[#f4eae0] cursor-pointer font-medium">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingMemberImg ? '保存中...' : '上传本地图片'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleMemberAvatarUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block font-medium mb-1">简略摘要（鼠标悬浮显示）</label>
                <input
                  type="text"
                  value={memberForm.summary}
                  onChange={(e) => setMemberForm((p) => ({ ...p, summary: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">详细生平介绍</label>
                <textarea
                  rows={3}
                  value={memberForm.bio}
                  onChange={(e) => setMemberForm((p) => ({ ...p, bio: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMemberModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#decbb2] hover:bg-[#f4eae0] cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#7c2d23] hover:bg-[#66221a] text-white font-medium cursor-pointer"
                >
                  保存并写入 .md
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Announcement Modal */}
      {annModalOpen && activeFamily && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-[#fffdf9] border border-[#decbb2] rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-[#7c2d23] text-white flex items-center justify-between">
              <h4 className="font-bold text-sm">{editingAnnId ? '编辑家族公告' : '发布新公告'}</h4>
              <button type="button" onClick={() => setAnnModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveAnn} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-medium mb-1">公告标题 *</label>
                <input
                  required
                  type="text"
                  value={annForm.title}
                  onChange={(e) => setAnnForm((p) => ({ ...p, title: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">发布日期</label>
                  <input
                    type="text"
                    value={annForm.date}
                    onChange={(e) => setAnnForm((p) => ({ ...p, date: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">发布人</label>
                  <input
                    type="text"
                    value={annForm.author}
                    onChange={(e) => setAnnForm((p) => ({ ...p, author: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                  />
                </div>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={annForm.pinned}
                  onChange={(e) => setAnnForm((p) => ({ ...p, pinned: e.target.checked }))}
                />
                <span>置顶此公告（轮播优先展示）</span>
              </label>

              <div className="p-3 rounded-xl bg-[#faf5ec] border border-[#e6d7c3] flex items-center justify-between gap-3">
                <div className="truncate">
                  <div className="font-medium">轮播配图（保存至指定图片目录）</div>
                  <div className="text-[11px] text-[#7b6a5b] truncate">
                    {annForm.image || '未上传配图'}
                  </div>
                </div>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#decbb2] cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingAnnImg ? '上传中...' : '上传配图'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAnnImageUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block font-medium mb-1">公告正文</label>
                <textarea
                  rows={4}
                  value={annForm.content}
                  onChange={(e) => setAnnForm((p) => ({ ...p, content: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAnnModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#decbb2] cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#7c2d23] text-white font-medium cursor-pointer"
                >
                  保存公告
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Family Create/Edit Modal */}
      {familyModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#fffdf9] border border-[#decbb2] rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-[#7c2d23] text-white flex items-center justify-between">
              <h4 className="font-bold text-sm">
                {editingFamilyMode === 'create' ? '新建家族档案 (.md)' : '编辑家族基本档案'}
              </h4>
              <button type="button" onClick={() => setFamilyModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveFamilyMeta} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-medium mb-1">家族文件标识（英文/数字，如 wang）*</label>
                <input
                  required
                  disabled={editingFamilyMode === 'edit'}
                  type="text"
                  placeholder="将生成 data/families/<标识>.md"
                  value={familyForm.id}
                  onChange={(e) => setFamilyForm((p) => ({ ...p, id: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white disabled:bg-[#f4ece0]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">家族名称 *</label>
                <input
                  required
                  type="text"
                  placeholder="如：太原王氏宗亲谱"
                  value={familyForm.name}
                  onChange={(e) => setFamilyForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">姓氏</label>
                  <input
                    type="text"
                    placeholder="如：王"
                    value={familyForm.surname}
                    onChange={(e) => setFamilyForm((p) => ({ ...p, surname: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">堂号</label>
                  <input
                    type="text"
                    placeholder="如：三槐堂"
                    value={familyForm.ancestralHall}
                    onChange={(e) => setFamilyForm((p) => ({ ...p, ancestralHall: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">字辈排行</label>
                <input
                  type="text"
                  placeholder="如：世德传家远诗书继泽长"
                  value={familyForm.generationOrder}
                  onChange={(e) => setFamilyForm((p) => ({ ...p, generationOrder: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">家训</label>
                <input
                  type="text"
                  value={familyForm.motto}
                  onChange={(e) => setFamilyForm((p) => ({ ...p, motto: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">家族简介</label>
                <textarea
                  rows={3}
                  value={familyForm.intro}
                  onChange={(e) => setFamilyForm((p) => ({ ...p, intro: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFamilyModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#decbb2] cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#7c2d23] text-white font-medium cursor-pointer"
                >
                  {editingFamilyMode === 'create' ? '创建家族 .md' : '保存更改'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* User Edit/Create Modal */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#fffdf9] border border-[#decbb2] rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-[#7c2d23] text-white flex items-center justify-between">
              <h4 className="font-bold text-sm">
                {editingUsername ? `编辑账号：${editingUsername}` : '新增用户账号'}
              </h4>
              <button type="button" onClick={() => setUserModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveUser} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-medium mb-1">登录用户名 *</label>
                <input
                  required
                  disabled={Boolean(editingUsername)}
                  type="text"
                  value={userForm.username}
                  onChange={(e) => setUserForm((p) => ({ ...p, username: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white disabled:bg-[#f4ece0]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">登录密码 *</label>
                <input
                  required
                  type="text"
                  value={userForm.password}
                  onChange={(e) => setUserForm((p) => ({ ...p, password: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">权限角色</label>
                <select
                  disabled={userForm.username === 'admin'}
                  value={userForm.role}
                  onChange={(e) =>
                    setUserForm((p) => ({ ...p, role: e.target.value as UserRole }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                >
                  <option value="member">家族成员（仅查看所属家族）</option>
                  <option value="admin">系统管理员（全部家族管理权限）</option>
                </select>
              </div>
              {userForm.role !== 'admin' && (
                <div>
                  <label className="block font-medium mb-1">所属家族</label>
                  <select
                    value={userForm.familyId}
                    onChange={(e) => setUserForm((p) => ({ ...p, familyId: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                  >
                    {families.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.id})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block font-medium mb-1">显示姓名</label>
                <input
                  type="text"
                  value={userForm.displayName}
                  onChange={(e) => setUserForm((p) => ({ ...p, displayName: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#dfd0ba] bg-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#decbb2] cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#7c2d23] text-white font-medium cursor-pointer"
                >
                  写入 users.md
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
