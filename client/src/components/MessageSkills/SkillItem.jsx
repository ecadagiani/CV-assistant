import PropTypes from 'prop-types';
import React from 'react';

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
}) {
  const id = useUniqId('tooltip-skill-');
  return (
    <>
      <SkillCircle data-tooltip-id={id}>
        {Array(5)
          .fill(null)
          .map((_, index) => (
            <SkillPoint
              $isAchieve={index + 1 <= score}
              $position={index}
              key={index} // eslint-disable-line react/no-array-index-key
            />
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

SkillItem.propTypes = {
  highlight: PropTypes.bool,
  image: PropTypes.string.isRequired,
  name: PropTypes.string.isRequired,
  score: PropTypes.number.isRequired,
  shrinkText: PropTypes.bool,
  tooltipText: PropTypes.string,
  transformImageSize: PropTypes.number,
};

const MemoizedSkillItem = React.memo(SkillItem);
export default MemoizedSkillItem;
