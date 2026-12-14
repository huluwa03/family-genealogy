export type UserRole = 'admin' | 'member';

export interface UserAccount {
  username: string;
  password: string;
  role: UserRole;
  familyId: string; // '*' for admin or specific family id
  displayName: string;
  memberId: string; // '-' if not bound to a specific member
}

export type Gender = 'male' | 'female';

export interface Announcement {
  id: string;
  title: string;
  date: string;
  author: string;
  pinned: boolean;
  image: string; // relative path like images/zhang/ann-ancestral.svg
  content: string;
}

export interface Member {
  id: string;
  name: string;
  gender: Gender;
  generation: number;
  generationName: string;
  fatherId: string;
  motherId: string;
  spouseIds: string[];
  birthDate: string;
  deathDate: string;
  avatar: string; // relative path like images/zhang/male-elder.svg
  summary: string;
  bio: string;
}

export interface SurnameEntry {
  id: string;
  surname: string;
  pinyin: string;
  origin: string;
  commonHalls: string;
  defaultPoem: string;
  description: string;
}

export interface FamilyData {
  id: string;
  name: string;
  surname: string;
  ancestralHall: string;
  generationOrder: string;
  motto: string;
  updatedAt: string;
  intro: string;
  announcements: Announcement[];
  members: Member[];
}

export interface RawFamilyFile {
  id: string;
  filename: string;
  content: string;
}

export interface StorageConfigInfo {
  usersFile: string;
  surnamesFile: string;
  familiesDir: string;
  imagesDir: string;
  resolved?: {
    usersFile: string;
    surnamesFile: string;
    familiesDir: string;
    imagesDir: string;
  };
}

export interface PositionedNode {
  member: Member;
  x: number;
  y: number;
  width: number;
  height: number;
  levelKey: number;
  isSpouseInUnit: boolean;
  isCenter?: boolean;
}

export interface TreeEdge {
  id: string;
  type: 'marriage' | 'parent-child';
  path: string;
  fromId: string;
  toId: string;
}

export interface LevelBanner {
  levelKey: number;
  label: string;
  y: number;
}

export interface GraphLayoutResult {
  nodes: PositionedNode[];
  edges: TreeEdge[];
  levels: LevelBanner[];
  width: number;
  height: number;
}
