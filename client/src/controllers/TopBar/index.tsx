import { useAtomValue } from 'jotai';

import LanguageSwitch from 'src/components/LanguageSwitch';
import { RESUME_NAME } from 'src/constants';
import { isArrivalState } from 'src/store/arrival';

import * as Styled from './styles';

/** The line over the conversation: the language, and the name once the welcome has left the page. */
function TopBar() {
  const isArrival = useAtomValue(isArrivalState);

  return (
    <Styled.TopBar>
      {!isArrival && <Styled.Name>{RESUME_NAME}</Styled.Name>}
      <Styled.Address>{window.location.host}</Styled.Address>
      <LanguageSwitch />
    </Styled.TopBar>
  );
}

export default TopBar;
