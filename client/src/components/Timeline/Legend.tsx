import { useTranslation } from 'react-i18next';

import * as Styled from './styles';

/** What the squares mean. A screen reader ignores them, and their legend. */
function Legend() {
  const { t } = useTranslation();
  return (
    <Styled.Legend aria-hidden="true">
      <Styled.LegendEntry $kind="work">{t('work')}</Styled.LegendEntry>
      <Styled.LegendEntry $kind="study">{t('studies')}</Styled.LegendEntry>
      <Styled.LegendEntry $kind="now">{t('this month')}</Styled.LegendEntry>
      <span>{t('1 cell = 1 month')}</span>
    </Styled.Legend>
  );
}

export default Legend;
