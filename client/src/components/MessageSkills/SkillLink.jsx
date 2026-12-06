import PropTypes from 'prop-types';
import React, { useMemo } from 'react';

import { LinkDiagonal, LinkVertical } from './styles';
import { getSkillCoord } from './utils';

function SkillLink({ from, nbColumns, nbRows, to }) {
  const fromPos = useMemo(() => getSkillCoord(from), [from]);
  const toPos = useMemo(() => getSkillCoord(to), [to]);

  const isVertical = fromPos.x === toPos.x;
  const isDiagonal = fromPos.y < toPos.y && fromPos.x !== toPos.x;

  if (!isVertical && !isDiagonal) {
    throw new Error('SkillLink: from and to, not compatible');
  }

  if (isDiagonal) {
    return <LinkDiagonal $fromPos={fromPos} $nbColumns={nbColumns} $nbRows={nbRows} $toPos={toPos} />;
  }
  return (
    <LinkVertical
      $fromPos={fromPos}
      $left={(fromPos.x + 1) * (100 / (nbColumns + 1))}
      $nbColumns={nbColumns}
      $nbRows={nbRows}
      $top={(fromPos.y + 1) * (100 / (nbRows + 1))}
      $toPos={toPos}
    />
  );
}

SkillLink.propTypes = {
  from: PropTypes.string.isRequired,
  nbColumns: PropTypes.number.isRequired,
  nbRows: PropTypes.number.isRequired,
  to: PropTypes.string.isRequired,
};

const MemoizedSkillLink = React.memo(SkillLink);
export default MemoizedSkillLink;
