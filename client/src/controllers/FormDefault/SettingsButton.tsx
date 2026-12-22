import { Popover, PopoverButton, PopoverPanel, Transition } from '@headlessui/react';
import { useAtomValue } from 'jotai';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';

import CogIcon from 'src/assets/icons/cog.svg?react';
import MailIcon from 'src/assets/icons/mail.svg?react';
import MenuIcon from 'src/assets/icons/menu.svg?react';
import ResetIcon from 'src/assets/icons/reset.svg?react';
import { useSocket } from 'src/chat/socket/useSocket';
import { useRestart } from 'src/chat/useRestart';
import { PAYLOADS } from 'src/constants/payloads';
import { useMobileSize } from 'src/hooks/useDevice';
import { incognitoState } from 'src/store/chat';

import * as Styled from './styles';

function SettingsButton() {
  const { i18n, t } = useTranslation();
  const { isConnected, sendDefaultMessage } = useSocket();
  const { restart } = useRestart();
  const disabledForIncognito = useAtomValue(incognitoState);
  const isMobileSize = useMobileSize();

  const onLanguageChange = (language: string) => () => {
    void i18n.changeLanguage(language);
  };

  const handleReset = () => {
    if (isConnected) {
      restart();
    }
  };

  return (
    <Styled.SettingsContainer $isMobile={isMobileSize}>
      <Popover as={Styled.SettingsPopoverContainer}>
        <PopoverButton $isMobile={isMobileSize} aria-label={t('settings')} as={Styled.SettingsPopoverButton}>
          {isMobileSize ? <MenuIcon /> : <CogIcon />}
        </PopoverButton>

        <Transition
          as={Fragment}
          enter="transition-enter"
          enterFrom="transition-enterFrom"
          enterTo="transition-enterTo"
          leave="transition-leave"
          leaveFrom="transition-leaveFrom"
          leaveTo="transition-leaveTo"
        >
          <PopoverPanel $isMobile={isMobileSize} as={Styled.SettingsPopoverPanel}>
            <Styled.SettingsItemContainer>
              {i18n.language === 'fr' ? (
                <Styled.SettingsItem onClick={onLanguageChange('en')}>
                  {t('english', { lng: 'en' })} 🇬🇧
                </Styled.SettingsItem>
              ) : (
                <Styled.SettingsItem onClick={onLanguageChange('fr')}>
                  {t('french', { lng: 'fr' })} 🇫🇷
                </Styled.SettingsItem>
              )}
              <Styled.SettingsItem disabled={!isConnected || disabledForIncognito} onClick={handleReset}>
                {t('reset')} <ResetIcon />
              </Styled.SettingsItem>
              <Styled.SettingsItem
                disabled={!isConnected || disabledForIncognito}
                onClick={() => {
                  sendDefaultMessage({ payload: PAYLOADS.CONTACT_SIMPLE, text: t('Contact Eden') });
                }}
              >
                {t('Contact Eden')} <MailIcon />
              </Styled.SettingsItem>
            </Styled.SettingsItemContainer>
          </PopoverPanel>
        </Transition>
      </Popover>
    </Styled.SettingsContainer>
  );
}

export default SettingsButton;
