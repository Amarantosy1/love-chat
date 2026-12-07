import { beforeEach, describe, expect, it } from 'vitest';

import type { ApiChat, ApiUser } from '../api/types';

import { SERVICE_NOTIFICATIONS_USER_ID } from '../config';
import {
  addAllowedUsername,
  COUPLE_FOCUS_STORAGE_KEY,
  type CouplePeerLookup,
  getCoupleFocusConfig,
  getDefaultCoupleFocusConfig,
  isChatAllowedInCoupleMode,
  isChatAlwaysAllowed,
  reloadCoupleFocusConfigFromStorage,
  removeAllowedUsername,
  resetCoupleFocusConfig,
  toggleAllowedChatId,
  updateCoupleFocusConfig,
} from './coupleConfig';

function makeLookup(): CouplePeerLookup {
  const chatsById: Record<string, ApiChat> = {
    1001: { id: '1001', type: 'chatTypePrivate', title: 'Partner' },
    '-100999': { id: '-100999', type: 'chatTypeSuperGroup', title: 'Our Home' },
    '-100888': { id: '-100888', type: 'chatTypeChannel', title: 'Public News' },
    2002: {
      id: '2002',
      type: 'chatTypePrivate',
      title: 'Diary Bot',
      usernames: [{ username: 'Love_Diary_Pzyzjq_Bot', isActive: true }],
    },
  };
  const usersById: Record<string, ApiUser> = {
    1001: {
      id: '1001',
      isMin: false,
      type: 'userTypeRegular',
      phoneNumber: '',
      firstName: 'Partner',
    },
    2002: {
      id: '2002',
      isMin: false,
      type: 'userTypeBot',
      phoneNumber: '',
      firstName: 'Diary Bot',
      usernames: [{ username: 'love_diary_pzyzjq_bot', isActive: true }],
    },
  };

  return {
    chats: { byId: chatsById },
    users: { byId: usersById },
    currentUserId: '5555',
  };
}

describe('coupleConfig', () => {
  beforeEach(() => {
    if (typeof globalThis.localStorage === 'undefined') {
      const store = new Map<string, string>();
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: {
          getItem: (key: string) => store.get(key) ?? undefined,
          setItem: (key: string, value: string) => {
            store.set(key, value);
          },
          removeItem: (key: string) => {
            store.delete(key);
          },
          clear: () => {
            store.clear();
          },
        },
      });
    }
    localStorage.clear();
    resetCoupleFocusConfig();
  });

  it('enables couple focus mode by default with clean presets', () => {
    const defaults = getDefaultCoupleFocusConfig('1001, -100999', '@AmarantosBot, love_diary_pzyzjq_bot');
    expect(defaults.enabled).toBe(true);
    expect(defaults.hideStories).toBe(true);
    expect(defaults.hidePromosAndAds).toBe(true);
    expect(defaults.hideArchived).toBe(true);
    expect(defaults.hideFolders).toBe(true);
    expect(defaults.allowedChatIds).toEqual(['1001', '-100999']);
    expect(defaults.allowedUsernames).toEqual(['amarantosbot', 'love_diary_pzyzjq_bot']);
  });

  it('always allows 777000 and currentUserId (Saved Messages)', () => {
    expect(isChatAlwaysAllowed(SERVICE_NOTIFICATIONS_USER_ID, '5555')).toBe(true);
    expect(isChatAlwaysAllowed('5555', '5555')).toBe(true);
    expect(isChatAlwaysAllowed('1001', '5555')).toBe(false);

    const lookup = makeLookup();
    const config = getDefaultCoupleFocusConfig('', '');
    expect(isChatAllowedInCoupleMode(SERVICE_NOTIFICATIONS_USER_ID, lookup, config)).toBe(true);
    expect(isChatAllowedInCoupleMode('5555', lookup, config)).toBe(true);
    expect(isChatAllowedInCoupleMode('1001', lookup, config)).toBe(false);
    expect(isChatAllowedInCoupleMode('-100888', lookup, config)).toBe(false);
  });

  it('matches allowed chatIds and case-insensitive @usernames', () => {
    const lookup = makeLookup();
    const config = getDefaultCoupleFocusConfig('-100999', '@LOVE_DIARY_PZYZJQ_BOT');

    expect(isChatAllowedInCoupleMode('-100999', lookup, config)).toBe(true);
    expect(isChatAllowedInCoupleMode('2002', lookup, config)).toBe(true);
    expect(isChatAllowedInCoupleMode('1001', lookup, config)).toBe(false);
    expect(isChatAllowedInCoupleMode('-100888', lookup, config)).toBe(false);
  });

  it('allows all chats when couple mode is disabled', () => {
    const lookup = makeLookup();
    const config = updateCoupleFocusConfig({ enabled: false });
    expect(isChatAllowedInCoupleMode('-100888', lookup, config)).toBe(true);
    expect(isChatAllowedInCoupleMode('1001', lookup, config)).toBe(true);
  });

  it('persists toggleAllowedChatId and username changes to localStorage', () => {
    toggleAllowedChatId('1001');
    addAllowedUsername('@Hermes_Amarantosyy_Bot');
    expect(getCoupleFocusConfig().allowedChatIds).toContain('1001');
    expect(getCoupleFocusConfig().allowedUsernames).toContain('hermes_amarantosyy_bot');

    const stored = localStorage.getItem(COUPLE_FOCUS_STORAGE_KEY);
    expect(stored).toBeTruthy();

    const reloaded = reloadCoupleFocusConfigFromStorage();
    expect(reloaded.allowedChatIds).toContain('1001');
    expect(reloaded.allowedUsernames).toContain('hermes_amarantosyy_bot');

    toggleAllowedChatId('1001');
    removeAllowedUsername('hermes_amarantosyy_bot');
    expect(getCoupleFocusConfig().allowedChatIds).not.toContain('1001');
    expect(getCoupleFocusConfig().allowedUsernames).not.toContain('hermes_amarantosyy_bot');
  });
});
