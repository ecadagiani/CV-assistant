import React, { useMemo } from 'react';

import type { SkillCategory } from 'contract/payloads';

import SkillItem from './SkillItem';
import SkillItemVariant from './SkillItemVariant';
import SkillLink from './SkillLink';
import { SkillCard, SkillTree, SkillTreeItem } from './styles';
import { getSkillCoord } from './utils';

function SkillColumn({ skillLinks, skills }: { skillLinks: SkillCategory['links']; skills: SkillCategory['skills'] }) {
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
          <SkillLink from={link.from} key={index} to={link.to} />
        ))}
        {Object.entries(skills).map(([skillKey, { item, variant }]) => (
          <SkillTreeItem $x={getSkillCoord(skillKey).x} $y={getSkillCoord(skillKey).y} key={skillKey}>
            {variant ? (
              <SkillItemVariant item={<SkillItem {...item} />} variant={<SkillItem {...variant} />} />
            ) : (
              <SkillItem {...item} />
            )}
          </SkillTreeItem>
        ))}
      </SkillTree>
    </SkillCard>
  );
}

const MemoizedSkillColumn = React.memo(SkillColumn);
export default MemoizedSkillColumn;
