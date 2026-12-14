import type {
  FamilyData,
  RawFamilyFile,
  StorageConfigInfo,
  SurnameEntry,
  UserAccount,
} from '../types/genealogy';
import {
  parseFamilyMd,
  parseSurnamesMd,
  parseUsersMd,
  serializeFamilyMd,
  serializeSurnamesMd,
  serializeUsersMd,
} from './markdownCodec';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || `请求失败 (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export async function fetchStorageConfig(): Promise<StorageConfigInfo> {
  return requestJson<StorageConfigInfo>('/__api/config');
}

export async function loadUsersFromMd(): Promise<UserAccount[]> {
  const data = await requestJson<{ content: string }>('/__api/users');
  return parseUsersMd(data.content);
}

export async function saveUsersToMd(users: UserAccount[]): Promise<void> {
  const content = serializeUsersMd(users);
  await requestJson('/__api/users', {
    method: 'PUT',
    body: JSON.stringify({ content }),
  });
}

export async function loadSurnamesFromMd(): Promise<SurnameEntry[]> {
  const data = await requestJson<{ content: string }>('/__api/surnames');
  return parseSurnamesMd(data.content);
}

export async function saveSurnamesToMd(surnames: SurnameEntry[]): Promise<void> {
  const content = serializeSurnamesMd(surnames);
  await requestJson('/__api/surnames', {
    method: 'PUT',
    body: JSON.stringify({ content }),
  });
}

export async function loadFamiliesFromMd(): Promise<FamilyData[]> {
  const data = await requestJson<{ families: RawFamilyFile[] }>('/__api/families');
  return data.families.map((file) => parseFamilyMd(file.id, file.content));
}

export async function saveFamilyToMd(family: FamilyData): Promise<void> {
  const nextFamily: FamilyData = {
    ...family,
    updatedAt: new Date().toISOString().slice(0, 10),
  };
  const content = serializeFamilyMd(nextFamily);
  await requestJson(`/__api/families/${encodeURIComponent(family.id)}`, {
    method: 'PUT',
    body: JSON.stringify({ content }),
  });
}

export async function deleteFamilyMd(familyId: string): Promise<void> {
  await requestJson(`/__api/families/${encodeURIComponent(familyId)}`, {
    method: 'DELETE',
  });
}

export function resolveAssetUrl(relativePath: string): string {
  if (!relativePath) return '';
  if (relativePath.startsWith('http://') || relativePath.startsWith('https://') || relativePath.startsWith('data:') || relativePath.startsWith('/')) {
    return relativePath;
  }
  return `/data/${relativePath}`;
}

export async function uploadImageToFamilyDir(
  familyId: string,
  file: File,
  preferredBaseName?: string
): Promise<{ path: string; url: string }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('读取本地图片失败'));
    reader.readAsDataURL(file);
  });

  const extMatch = /\.([a-zA-Z0-9]+)$/.exec(file.name);
  const ext = extMatch ? extMatch[1].toLowerCase() : 'png';
  const baseName = (preferredBaseName || `img-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `${baseName}-${Date.now()}.${ext}`;

  return requestJson<{ path: string; url: string }>(`/__api/images/${encodeURIComponent(familyId)}`, {
    method: 'POST',
    body: JSON.stringify({ filename, dataUrl }),
  });
}
