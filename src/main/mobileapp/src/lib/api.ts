import * as SecureStore from 'expo-secure-store';
import { File } from 'expo-file-system';

import { mergeServerWorkItems, saveActiveWorkPeriod } from './local-store';
import type { ActiveWorkPage, ActiveWorkPeriod, AuthSession, WorkItem } from './types';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '');
const SESSION_KEY = 'field-worker-session';

export async function getSession(): Promise<AuthSession | null> {
  const value = await SecureStore.getItemAsync(SESSION_KEY);
  return value ? (JSON.parse(value) as AuthSession) : null;
}

async function saveSession(session: AuthSession) {
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
}

function apiUrl(path: string) {
  if (!API_BASE_URL) {
    throw new Error('Set EXPO_PUBLIC_API_URL to the backend URL before signing in.');
  }
  return `${API_BASE_URL}${path}`;
}

async function responseMessage(response: Response) {
  const text = await response.text();
  if (!text) return `Request failed (${response.status})`;
  try {
    const body = JSON.parse(text) as { errorMessage?: string; message?: string };
    return body.errorMessage ?? body.message ?? text;
  } catch {
    return text;
  }
}

export async function login(username: string, password: string): Promise<AuthSession> {
  const response = await fetch(apiUrl('/api/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (!response.ok) throw new Error(await responseMessage(response));
  const result = (await response.json()) as AuthSession;
  if (!result.token || !result.refreshToken || !result.username) {
    throw new Error('The server returned an incomplete login response.');
  }
  await saveSession(result);
  return result;
}

async function refreshSession(session: AuthSession): Promise<AuthSession | null> {
  const response = await fetch(apiUrl('/api/auth/refresh'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: session.refreshToken }),
  });
  if (!response.ok) return null;
  const refreshed = (await response.json()) as AuthSession;
  await saveSession(refreshed);
  return refreshed;
}

async function authorizedFetch(path: string, init: RequestInit = {}, retried = false) {
  const session = await getSession();
  if (!session) throw new Error('Please sign in again.');
  const response = await fetch(apiUrl(path), {
    ...init,
    headers: {
      ...init.headers,
      Authorization: `Bearer ${session.token}`,
    },
  });
  if (response.status === 401 && !retried) {
    const refreshed = await refreshSession(session);
    if (refreshed) return authorizedFetch(path, init, true);
  }
  return response;
}

export async function fetchActiveWork(
  username: string
): Promise<{ workItems: WorkItem[]; activePeriod: ActiveWorkPeriod | null }> {
  const firstResponse = await authorizedFetch('/api/v1/field-readings/active?page=0&size=100');
  if (!firstResponse.ok) throw new Error(await responseMessage(firstResponse));
  const firstPage = (await firstResponse.json()) as ActiveWorkPage;
  validateActiveWorkPage(firstPage);
  const workItems = [...firstPage.content];
  for (let page = 1; page < firstPage.totalPages; page += 1) {
    const response = await authorizedFetch(`/api/v1/field-readings/active?page=${page}&size=100`);
    if (!response.ok) throw new Error(await responseMessage(response));
    const result = (await response.json()) as ActiveWorkPage;
    validateActiveWorkPage(result);
    if (result.workYear !== firstPage.workYear || result.workMonth !== firstPage.workMonth) {
      throw new Error('The active work month changed while syncing. Please sync again.');
    }
    workItems.push(...result.content);
  }
  await mergeServerWorkItems(username, workItems);
  const activePeriod = firstPage.workYear === null || firstPage.workMonth === null
    ? null
    : { year: firstPage.workYear, month: firstPage.workMonth };
  await saveActiveWorkPeriod(username, activePeriod);
  return { workItems, activePeriod };
}

function validateActiveWorkPage(page: ActiveWorkPage): void {
  const noActivePeriod = page.workYear === null && page.workMonth === null;
  const hasValidPeriod = page.workYear !== null && page.workMonth !== null
    && Number.isInteger(page.workYear) && Number.isInteger(page.workMonth)
    && page.workYear >= 1 && page.workMonth >= 1 && page.workMonth <= 12;
  if (!noActivePeriod && !hasValidPeriod) {
    throw new Error(
      'The backend did not return its active work month. Restart the backend with the latest code, then sync again.'
    );
  }
  if (!Array.isArray(page.content) || !Number.isInteger(page.totalPages)) {
    throw new Error('The backend returned an invalid active-work response. Check the backend version and sync again.');
  }
}

export async function submitWorkItem(
  itemId: number,
  reading: string,
  remark: string,
  photoUris: string[]
) {
  const body = new FormData();
  if (reading.trim()) body.append('reading', reading.trim());
  if (remark.trim()) body.append('remark', remark.trim());
  photoUris.forEach((uri) => body.append('photos', new File(uri)));
  const response = await authorizedFetch(`/api/v1/field-readings/${itemId}/submission`, {
    method: 'POST',
    body,
  });
  if (!response.ok) throw new Error(await responseMessage(response));
  return (await response.json()) as WorkItem;
}

export async function logout(session: AuthSession) {
  const response = await fetch(apiUrl('/api/auth/logout'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.token}`,
    },
    body: JSON.stringify({ refreshToken: session.refreshToken }),
  });
  if (!response.ok) throw new Error(await responseMessage(response));
  await SecureStore.deleteItemAsync(SESSION_KEY);
}
