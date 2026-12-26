import { useTranslation } from 'react-i18next';

import type { Level } from './monthLevels';

import { COUNT_LEVELS } from './monthLevels';
import * as Styled from './styles';

type LegendProps = {
  /** Whether some month holds more events than the darkest shade says. */
  hasMore: boolean;
  /** The shades on the page: the legend explains no other. */
  levels: ReadonlySet<Level>;
};

/** What the shades of the squares mean. A screen reader skips it, as it does the squares. */
function Legend({ hasMore, levels }: LegendProps) {
  const { t } = useTranslation();
  const counts = COUNT_LEVELS.filter((level) => levels.has(level));
  const highest = counts.at(-1) ?? 0;
  const highestText = hasMore
    ? t('x_or_more_activities_in_month', { count: highest })
    : t('x_activities_in_month', { count: highest });

  return (
    <Styled.Legend aria-hidden="true">
      <span>{t('1 cell = 1 month')}</span>
      {counts.map((level) => (
        <Styled.LegendEntry $level={level} key={level}>
          {level === highest ? highestText : level}
        </Styled.LegendEntry>
      ))}
      {levels.has('now') && <Styled.LegendEntry $level="now">{t('this month')}</Styled.LegendEntry>}
    </Styled.Legend>
  );
}

export default Legend;
