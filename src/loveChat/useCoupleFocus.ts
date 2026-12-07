import { useEffect, useState } from '../lib/teact/teact';

import {
  type CoupleFocusConfig,
  getCoupleFocusConfig,
  isCoupleFocusModalOpen,
  subscribeCoupleFocus,
  subscribeCoupleFocusModal,
} from './coupleConfig';

export function useCoupleFocus(): CoupleFocusConfig {
  const [config, setConfig] = useState<CoupleFocusConfig>(() => getCoupleFocusConfig());

  useEffect(() => {
    setConfig(getCoupleFocusConfig());
    return subscribeCoupleFocus(setConfig);
  }, []);

  return config;
}

export function useCoupleFocusModalOpen(): boolean {
  const [isOpen, setIsOpen] = useState<boolean>(() => isCoupleFocusModalOpen());

  useEffect(() => {
    setIsOpen(isCoupleFocusModalOpen());
    return subscribeCoupleFocusModal(setIsOpen);
  }, []);

  return isOpen;
}
