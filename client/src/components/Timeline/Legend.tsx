import { useTranslation } from 'react-i18next';

import type { Level } from './monthLevels';

import { COUNT_LEVELS } from './monthLevels';
import * as Styled from './styles';

type LegendProps = {
  /** A month holds more events than the last shade says. */
  hasMore: boolean;
  /** Those of the squares: the legend explains no other one. */
  levels: ReadonlySet<Level>;
};

/** What the shades of the squares mean. A screen reader ignores them, and their legend. */
function Legend({ hasMore, levels }: LegendProps) {
  const { t } = useTranslation();
  const counts = COUNT_LEVELS.filter((level) => levels.has(level));
  const highest = counts.at(-1) ?? 0;
  const unit = highest > 1 ? t('activities in the month') : t('activity in the month');

  return (
    <Styled.Legend aria-hidden="true">
      <span>{t('1 cell = 1 month')}</span>
      {counts.map((level) => (
        <Styled.LegendEntry $level={level} key={level}>
          {[level, hasMore && level === highest && t('or more'), level === highest && unit]
            .filter((part) => part !== false)
            .join(' ')}
        </Styled.LegendEntry>
      ))}
      {levels.has('now') && <Styled.LegendEntry $level="now">{t('this month')}</Styled.LegendEntry>}
    </Styled.Legend>
  );
}

export default Legend;
