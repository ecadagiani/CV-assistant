import PropTypes from 'prop-types';
import React, { useMemo } from 'react';

import SkillItem from './SkillItem';
import SkillItemVariant from './SkillItemVariant';
import SkillLink from './SkillLink';
import { SkillCard, SkillTree, SkillTreeItem } from './styles';
import { getSkillCoord } from './utils';

function SkillColumn({ skillLinks, skills }) {
  const { nbColumns, nbRows } = useMemo(
    () => ({
      nbColumns: Object.keys(skills).reduce((acc, skillPos) => Math.max(acc, getSkillCoord(skillPos).x + 1), 0),
      nbRows: Object.keys(skills).reduce((acc, skillPos) => Math.max(acc, getSkillCoord(skillPos).y + 1), 0),
    }),
    [skills],
  );

  return (
    <SkillCard>
      <SkillTree $nbColumns={nbColumns} $nbRows={nbRows}>
        {skillLinks.map((link, index) => (
          <SkillLink
            from={link.from}
            key={index} // eslint-disable-line react/no-array-index-key
            nbColumns={nbColumns}
            nbRows={nbRows}
            to={link.to}
          />
        ))}
        {Object.keys(skills).map((skillKey) => (
          <SkillTreeItem
            $nbColumns={nbColumns}
            $nbRows={nbRows}
            $x={getSkillCoord(skillKey).x}
            $y={getSkillCoord(skillKey).y}
            key={skillKey} // eslint-disable-line react/no-array-index-key
          >
            {skills[skillKey].variant ? (
              <SkillItemVariant
                item={<SkillItem {...skills[skillKey].item} />}
                variant={<SkillItem {...skills[skillKey].variant} />}
              />
            ) : (
              <SkillItem {...skills[skillKey].item} />
            )}
          </SkillTreeItem>
        ))}
      </SkillTree>
    </SkillCard>
  );
}

SkillColumn.propTypes = {
  skillLinks: PropTypes.arrayOf(
    PropTypes.shape({
      from: PropTypes.string.isRequired,
      to: PropTypes.string.isRequired,
    }),
  ).isRequired,
  skills: PropTypes.objectOf(
    PropTypes.shape({
      item: PropTypes.shape({
        highlight: PropTypes.bool,
        image: PropTypes.string.isRequired,
        name: PropTypes.string.isRequired,
        score: PropTypes.number.isRequired,
        shrinkText: PropTypes.bool,
        tooltipText: PropTypes.string,
        transformImageSize: PropTypes.number,
      }),
      variant: PropTypes.shape({
        highlight: PropTypes.bool,
        image: PropTypes.string.isRequired,
        name: PropTypes.string.isRequired,
        score: PropTypes.number.isRequired,
        shrinkText: PropTypes.bool,
        tooltipText: PropTypes.string,
        transformImageSize: PropTypes.number,
      }),
    }),
  ).isRequired,
};

const MemoizedSkillColumn = React.memo(SkillColumn);
export default MemoizedSkillColumn;
