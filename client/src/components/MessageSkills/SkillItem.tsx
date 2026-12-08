import React from 'react';

import type { SkillItem as SkillItemData } from 'contract/payloads';

import Tooltip from 'src/components/Tooltip';
import { useUniqId } from 'src/hooks/useUniqId';

import { SkillCircle, SkillImage, SkillName, SkillPoint } from './styles';

function SkillItem({
  highlight = false,
  image,
  name,
  score,
  shrinkText = false,
  tooltipText = '',
  transformImageSize = 1,
}: SkillItemData) {
  const id = useUniqId('tooltip-skill-');
  return (
    <>
      <SkillCircle data-tooltip-id={id}>
        {Array(5)
          .fill(null)
          .map((_, index) => (
            <SkillPoint $isAchieve={index + 1 <= score} $position={index} key={index} />
          ))}
        <SkillImage $transformImageSize={transformImageSize} alt={name} src={image} />
        <SkillName $highlight={highlight} $shrinkText={shrinkText}>
          {name}
        </SkillName>
      </SkillCircle>
      {tooltipText && <Tooltip content={tooltipText} id={id} offset={30} place="top" />}
    </>
  );
}

const MemoizedSkillItem = React.memo(SkillItem);
export default MemoizedSkillItem;
