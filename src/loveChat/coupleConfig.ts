import type { ApiChat, ApiUser, ApiUsername } from '../api/types';

import {
  COUPLE_ALLOWED_IDS_RAW,
  COUPLE_ALLOWED_USERNAMES_RAW,
  SERVICE_NOTIFICATIONS_USER_ID,
} from '../config';

export const COUPLE_FOCUS_STORAGE_KEY = 'love-chat-focus-config-v1';

export type CoupleFocusConfig = {
  enabled: boolean;
  allowedChatIds: string[];
  allowedUsernames: string[];
  hideStories: boolean;
  hidePromosAndAds: boolean;
  hideArchived: boolean;
  hideFolders: boolean;
};

export type CouplePeerLookup = {
  chats?: { byId: Record<string, ApiChat> };
  users?: { byId: Record<string, ApiUser> };
  currentUserId?: string;
};

type ConfigListener = (config: CoupleFocusConfig) => void;
type ModalListener = (isOpen: boolean) => void;

const configListeners = new Set<ConfigListener>();
const modalListeners = new Set<ModalListener>();

let isModalOpenState = false;

export function normalizeChatId(raw: string): string {
  return raw.trim();
}

export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/^@+/, '').toLowerCase();
}

function parseList(raw: string, normalizer: (value: string) => string): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  raw.split(/[\s,;]+/).forEach((item) => {
    const normalized = normalizer(item);
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      result.push(normalized);
    }
  });
  return result;
}

export function getDefaultCoupleFocusConfig(
  idsRaw = COUPLE_ALLOWED_IDS_RAW,
  usernamesRaw = COUPLE_ALLOWED_USERNAMES_RAW,
): CoupleFocusConfig {
  return {
    enabled: true,
    allowedChatIds: parseList(idsRaw, normalizeChatId),
    allowedUsernames: parseList(usernamesRaw, normalizeUsername),
    hideStories: true,
    hidePromosAndAds: true,
    hideArchived: true,
    hideFolders: true,
  };
}

function sanitizeConfig(raw: unknown, fallback: CoupleFocusConfig): CoupleFocusConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return fallback;
  }

  const candidate = raw as Partial<CoupleFocusConfig>;
  const allowedChatIds = Array.isArray(candidate.allowedChatIds)
    ? parseList(candidate.allowedChatIds.filter((item): item is string => typeof item === 'string').join(','),
      normalizeChatId)
    : fallback.allowedChatIds;
  const allowedUsernames = Array.isArray(candidate.allowedUsernames)
    ? parseList(candidate.allowedUsernames.filter((item): item is string => typeof item === 'string').join(','),
      normalizeUsername)
    : fallback.allowedUsernames;

  return {
    enabled: typeof candidate.enabled === 'boolean' ? candidate.enabled : fallback.enabled,
    allowedChatIds,
    allowedUsernames,
    hideStories: typeof candidate.hideStories === 'boolean' ? candidate.hideStories : fallback.hideStories,
    hidePromosAndAds: typeof candidate.hidePromosAndAds === 'boolean'
      ? candidate.hidePromosAndAds : fallback.hidePromosAndAds,
    hideArchived: typeof candidate.hideArchived === 'boolean' ? candidate.hideArchived : fallback.hideArchived,
    hideFolders: typeof candidate.hideFolders === 'boolean' ? candidate.hideFolders : fallback.hideFolders,
  };
}

function readStoredConfig(): CoupleFocusConfig {
  const defaults = getDefaultCoupleFocusConfig();
  if (typeof localStorage === 'undefined') {
    return defaults;
  }

  try {
    const serialized = localStorage.getItem(COUPLE_FOCUS_STORAGE_KEY);
    if (!serialized) {
      return defaults;
    }
    return sanitizeConfig(JSON.parse(serialized), defaults);
  } catch {
    return defaults;
  }
}

let cachedConfig: CoupleFocusConfig = readStoredConfig();

function persistAndNotify(nextConfig: CoupleFocusConfig) {
  cachedConfig = nextConfig;
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(COUPLE_FOCUS_STORAGE_KEY, JSON.stringify(nextConfig));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }
  configListeners.forEach((listener) => listener(nextConfig));
}

export function reloadCoupleFocusConfigFromStorage(): CoupleFocusConfig {
  cachedConfig = readStoredConfig();
  return cachedConfig;
}

export function getCoupleFocusConfig(): CoupleFocusConfig {
  return cachedConfig;
}

export function updateCoupleFocusConfig(patch: Partial<CoupleFocusConfig>): CoupleFocusConfig {
  const next = sanitizeConfig({ ...cachedConfig, ...patch }, cachedConfig);
  persistAndNotify(next);
  return next;
}

export function resetCoupleFocusConfig(): CoupleFocusConfig {
  const defaults = getDefaultCoupleFocusConfig();
  persistAndNotify(defaults);
  return defaults;
}

export function toggleAllowedChatId(chatId: string): CoupleFocusConfig {
  const normalized = normalizeChatId(chatId);
  if (!normalized) return cachedConfig;

  const exists = cachedConfig.allowedChatIds.includes(normalized);
  const allowedChatIds = exists
    ? cachedConfig.allowedChatIds.filter((id) => id !== normalized)
    : [...cachedConfig.allowedChatIds, normalized];

  return updateCoupleFocusConfig({ allowedChatIds });
}

export function addAllowedUsername(username: string): CoupleFocusConfig {
  const normalized = normalizeUsername(username);
  if (!normalized || cachedConfig.allowedUsernames.includes(normalized)) {
    return cachedConfig;
  }
  return updateCoupleFocusConfig({
    allowedUsernames: [...cachedConfig.allowedUsernames, normalized],
  });
}

export function removeAllowedUsername(username: string): CoupleFocusConfig {
  const normalized = normalizeUsername(username);
  return updateCoupleFocusConfig({
    allowedUsernames: cachedConfig.allowedUsernames.filter((item) => item !== normalized),
  });
}

export function subscribeCoupleFocus(listener: ConfigListener): () => void {
  configListeners.add(listener);
  return () => {
    configListeners.delete(listener);
  };
}

export function openCoupleFocusModal() {
  isModalOpenState = true;
  modalListeners.forEach((listener) => listener(true));
}

export function closeCoupleFocusModal() {
  isModalOpenState = false;
  modalListeners.forEach((listener) => listener(false));
}

export function isCoupleFocusModalOpen(): boolean {
  return isModalOpenState;
}

export function subscribeCoupleFocusModal(listener: ModalListener): () => void {
  modalListeners.add(listener);
  return () => {
    modalListeners.delete(listener);
  };
}

export function isChatAlwaysAllowed(chatId: string, currentUserId?: string): boolean {
  return chatId === SERVICE_NOTIFICATIONS_USER_ID || (Boolean(currentUserId) && chatId === currentUserId);
}

function extractUsernames(usernames?: ApiUsername[]): string[] {
  if (!usernames?.length) return [];
  return usernames
    .map((entry) => normalizeUsername(entry.username))
    .filter(Boolean);
}

export function isChatAllowedInCoupleMode(
  chatId: string,
  lookup: CouplePeerLookup,
  config: CoupleFocusConfig,
): boolean {
  if (!config.enabled) {
    return true;
  }

  if (isChatAlwaysAllowed(chatId, lookup.currentUserId)) {
    return true;
  }

  if (config.allowedChatIds.includes(chatId)) {
    return true;
  }

  if (!config.allowedUsernames.length) {
    return false;
  }

  const chat = lookup.chats?.byId[chatId];
  const user = lookup.users?.byId[chatId];
  const candidateUsernames = [
    ...extractUsernames(chat?.usernames),
    ...extractUsernames(user?.usernames),
  ];

  return candidateUsernames.some((username) => config.allowedUsernames.includes(username));
}
