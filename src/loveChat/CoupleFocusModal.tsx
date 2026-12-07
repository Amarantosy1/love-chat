import { memo, useMemo, useState } from '../lib/teact/teact';
import { withGlobal } from '../global';

import type { ApiChat, ApiUser } from '../api/types';

import { VAPID_SERVER_KEY, WS_PROXY_PATH } from '../config';
import {
  getChatTitle,
  getMainUsername,
  getUserFullName,
  isChatChannel,
  isChatCommunity,
  isChatGroup,
  isUserBot,
} from '../global/helpers';
import buildClassName from '../util/buildClassName';
import { subscribe } from '../util/notifications';
import {
  addAllowedUsername,
  closeCoupleFocusModal,
  isChatAlwaysAllowed,
  normalizeChatId,
  normalizeUsername,
  removeAllowedUsername,
  resetCoupleFocusConfig,
  toggleAllowedChatId,
  updateCoupleFocusConfig,
} from './coupleConfig';
import { useCoupleFocus, useCoupleFocusModalOpen } from './useCoupleFocus';

import useLang from '../hooks/useLang';
import useLastCallback from '../hooks/useLastCallback';

import Avatar from '../components/common/Avatar';
import Button from '../components/ui/Button';
import InputText from '../components/ui/InputText';
import Modal from '../components/ui/Modal';
import Switcher from '../components/ui/Switcher';

import './CoupleFocusModal.scss';

type StateProps = {
  chatsById: Record<string, ApiChat>;
  usersById: Record<string, ApiUser>;
  activeChatIds?: string[];
  currentUserId?: string;
};

type PeerCandidate = {
  id: string;
  title: string;
  subtitle: string;
  peer: ApiChat | ApiUser;
};

function isStandalonePwa() {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return Boolean(nav.standalone) || window.matchMedia('(display-mode: standalone)').matches;
}

const CoupleFocusModal = ({
  chatsById,
  usersById,
  activeChatIds,
  currentUserId,
}: StateProps) => {
  const isOpen = useCoupleFocusModalOpen();
  const config = useCoupleFocus();
  const lang = useLang();

  const [manualInput, setManualInput] = useState('');
  const [filterQuery, setFilterQuery] = useState('');
  const [pushStatusMsg, setPushStatusMsg] = useState('');

  const peerCandidates = useMemo(() => {
    const orderedIds = activeChatIds?.length ? activeChatIds : Object.keys(chatsById);
    const seen = new Set<string>();
    const results: PeerCandidate[] = [];

    orderedIds.forEach((chatId) => {
      if (seen.has(chatId) || isChatAlwaysAllowed(chatId, currentUserId)) return;
      const chat = chatsById[chatId];
      if (!chat || isChatChannel(chat) || isChatCommunity(chat)) return;

      seen.add(chatId);
      const user = usersById[chatId];
      const title = user ? (getUserFullName(lang, user) || getChatTitle(lang, chat)) : getChatTitle(lang, chat);
      const username = (user && getMainUsername(user)) || getMainUsername(chat);
      const kindLabel = user
        ? (isUserBot(user) ? 'Bot' : '私聊')
        : (isChatGroup(chat) ? '群组' : '会话');
      const subtitle = username ? `@${username} · ${kindLabel} · ${chatId}` : `${kindLabel} · ${chatId}`;

      results.push({
        id: chatId,
        title,
        subtitle,
        peer: user || chat,
      });
    });

    return results;
  }, [activeChatIds, chatsById, currentUserId, lang, usersById]);

  const filteredCandidates = useMemo(() => {
    const query = filterQuery.trim().toLowerCase();
    if (!query) return peerCandidates.slice(0, 60);
    return peerCandidates
      .filter((item) => item.title.toLowerCase().includes(query) || item.subtitle.toLowerCase().includes(query))
      .slice(0, 60);
  }, [filterQuery, peerCandidates]);

  const handleClose = useLastCallback(() => {
    closeCoupleFocusModal();
  });

  const handleToggleEnabled = useLastCallback((checked: boolean) => {
    updateCoupleFocusConfig({ enabled: checked });
  });

  const handleToggleHideStories = useLastCallback((checked: boolean) => {
    updateCoupleFocusConfig({ hideStories: checked });
  });

  const handleToggleHideArchived = useLastCallback((checked: boolean) => {
    updateCoupleFocusConfig({ hideArchived: checked });
  });

  const handleToggleHideFolders = useLastCallback((checked: boolean) => {
    updateCoupleFocusConfig({ hideFolders: checked });
  });

  const handleToggleHidePromos = useLastCallback((checked: boolean) => {
    updateCoupleFocusConfig({ hidePromosAndAds: checked });
  });

  const handleAddManual = useLastCallback(() => {
    const trimmed = manualInput.trim();
    if (!trimmed) return;

    if (/^-?\d+$/.test(trimmed)) {
      const id = normalizeChatId(trimmed);
      if (!config.allowedChatIds.includes(id)) {
        toggleAllowedChatId(id);
      }
    } else {
      const username = normalizeUsername(trimmed);
      if (username) {
        addAllowedUsername(username);
      }
    }
    setManualInput('');
  });

  const handleManualKeyDown = useLastCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddManual();
    }
  });

  const handleManualInputChange = useLastCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setManualInput(e.currentTarget.value);
  });

  const handleFilterChange = useLastCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setFilterQuery(e.currentTarget.value);
  });

  const handleEnablePush = useLastCallback(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPushStatusMsg('当前环境不支持 Web Notification（iOS 需先添加到主屏幕）');
      return;
    }

    setPushStatusMsg('正在请求通知权限并同步推送订阅...');
    void subscribe().then(() => {
      setPushStatusMsg(`当前权限：${Notification.permission}`);
    }).catch(() => {
      setPushStatusMsg('通知权限请求未完成，请在系统设置中检查权限');
    });
  });

  const handleReset = useLastCallback(() => {
    resetCoupleFocusConfig();
  });

  const standalone = isStandalonePwa();
  const notificationPermission = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      hasCloseButton
      className="LoveChatModal"
      title="Love Chat 专属空间"
    >
      <div className="love-chat-section">
        <div className="love-chat-row">
          <div className="love-chat-row-text">
            <span className="love-chat-row-title">情侣专属精简模式</span>
            <span className="love-chat-row-desc">
              仅显示白名单内的伴侣私聊、小窝群、专属 Bot、收藏夹与验证码（777000）
            </span>
          </div>
          <Switcher
            id="love-chat-focus-enabled"
            label="情侣专属精简模式"
            checked={config.enabled}
            onCheck={handleToggleEnabled}
          />
        </div>
      </div>

      <div className="love-chat-section">
        <div className="love-chat-section-title">专属白名单（点击会话勾选或手动添加 @username / ID）</div>

        <div className="love-chat-add-bar">
          <InputText
            className="love-chat-add-input"
            value={manualInput}
            placeholder="输入 @username 或会话 ID（如 -100123456）"
            onChange={handleManualInputChange}
            onKeyDown={handleManualKeyDown}
            noMargin
          />
          <Button size="smaller" onClick={handleAddManual}>添加</Button>
        </div>

        {(config.allowedUsernames.length > 0 || config.allowedChatIds.length > 0) && (
          <div className="love-chat-tags">
            {config.allowedUsernames.map((username) => (
              <button
                key={`u:${username}`}
                type="button"
                className="love-chat-tag"
                onClick={() => removeAllowedUsername(username)}
                title="点击移除"
              >
                <span>
                  @
                  {username}
                </span>
                <span>×</span>
              </button>
            ))}
            {config.allowedChatIds.map((chatId) => {
              const chat = chatsById[chatId];
              const user = usersById[chatId];
              const label = user
                ? (getUserFullName(lang, user) || chatId)
                : (chat ? getChatTitle(lang, chat) : chatId);
              return (
                <button
                  key={`id:${chatId}`}
                  type="button"
                  className="love-chat-tag"
                  onClick={() => toggleAllowedChatId(chatId)}
                  title={`点击移除 (${chatId})`}
                >
                  <span>{label}</span>
                  <span>×</span>
                </button>
              );
            })}
          </div>
        )}

        <InputText
          value={filterQuery}
          placeholder="搜索已加载的私聊、群组或 Bot..."
          onChange={handleFilterChange}
          noMargin
        />

        <div className="love-chat-peer-list">
          {filteredCandidates.map((item) => {
            const isSelected = config.allowedChatIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                className={buildClassName('love-chat-peer-item', isSelected && 'is-selected')}
                onClick={() => toggleAllowedChatId(item.id)}
              >
                <Avatar size="small" peer={item.peer} />
                <div className="love-chat-peer-meta">
                  <span className="love-chat-peer-name">{item.title}</span>
                  <span className="love-chat-peer-sub">{item.subtitle}</span>
                </div>
                <span className="love-chat-peer-badge">{isSelected ? '已保留' : '加入'}</span>
              </button>
            );
          })}
          {filteredCandidates.length === 0 && (
            <span className="love-chat-row-desc">
              暂无匹配的已加载会话，可先关闭专属模式在列表中右键/长按目标会话加入白名单。
            </span>
          )}
        </div>
      </div>

      <div className="love-chat-section">
        <div className="love-chat-section-title">界面净化</div>
        <div className="love-chat-row">
          <span className="love-chat-row-title">隐藏 Stories 动态栏</span>
          <Switcher
            id="love-chat-hide-stories"
            label="隐藏 Stories 动态栏"
            checked={config.hideStories}
            onCheck={handleToggleHideStories}
          />
        </div>
        <div className="love-chat-row">
          <span className="love-chat-row-title">隐藏归档会话入口</span>
          <Switcher
            id="love-chat-hide-archived"
            label="隐藏归档会话入口"
            checked={config.hideArchived}
            onCheck={handleToggleHideArchived}
          />
        </div>
        <div className="love-chat-row">
          <span className="love-chat-row-title">隐藏文件夹分类标签</span>
          <Switcher
            id="love-chat-hide-folders"
            label="隐藏文件夹分类标签"
            checked={config.hideFolders}
            onCheck={handleToggleHideFolders}
          />
        </div>
        <div className="love-chat-row">
          <span className="love-chat-row-title">隐藏广告与官方推广入口</span>
          <Switcher
            id="love-chat-hide-promos"
            label="隐藏广告与官方推广入口"
            checked={config.hidePromosAndAds}
            onCheck={handleToggleHidePromos}
          />
        </div>
      </div>

      <div className="love-chat-section">
        <div className="love-chat-section-title">iOS PWA 与连接状态</div>
        <div className="love-chat-status-line">
          <span>运行形态</span>
          <span className="love-chat-status-value">
            {standalone ? '主屏幕 PWA（已激活）' : '浏览器标签页（iOS 请点击分享 → 添加到主屏幕）'}
          </span>
        </div>
        <div className="love-chat-status-line">
          <span>WebSocket 网关</span>
          <span className="love-chat-status-value">
            {WS_PROXY_PATH ? `免代理反代 (${WS_PROXY_PATH})` : '直连 Telegram 官方节点'}
          </span>
        </div>
        <div className="love-chat-status-line">
          <span>推送通知</span>
          <span className="love-chat-status-value">
            {`${notificationPermission} · ${VAPID_SERVER_KEY ? 'VAPID 已配置' : '未配置 VAPID_KEY'}`}
          </span>
        </div>
        {pushStatusMsg && (
          <span className="love-chat-row-desc">{pushStatusMsg}</span>
        )}
        <div>
          <Button size="smaller" onClick={handleEnablePush}>请求通知权限 / 刷新推送</Button>
        </div>
      </div>

      <div className="love-chat-actions-footer">
        <Button size="smaller" color="translucent" onClick={handleReset}>恢复默认配置</Button>
        <Button size="smaller" onClick={handleClose}>完成</Button>
      </div>
    </Modal>
  );
};

export default memo(withGlobal(
  (global): Complete<StateProps> => ({
    chatsById: global.chats.byId,
    usersById: global.users.byId,
    activeChatIds: global.chats.listIds.active,
    currentUserId: global.currentUserId,
  }),
)(CoupleFocusModal));
