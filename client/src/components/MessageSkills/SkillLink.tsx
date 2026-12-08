import React, { useMemo } from 'react';

import { LinkDiagonal, LinkVertical } from './styles';
import { getSkillCoord } from './utils';

function SkillLink({ from, to }: { from: string; to: string }) {
  const fromPos = useMemo(() => getSkillCoord(from), [from]);
  const toPos = useMemo(() => getSkillCoord(to), [to]);

  const isVertical = fromPos.x === toPos.x;
  const isDiagonal = fromPos.y < toPos.y && fromPos.x !== toPos.x;

  if (!isVertical && !isDiagonal) {
    throw new Error('SkillLink: from and to, not compatible');
  }

  if (isDiagonal) {
    return <LinkDiagonal $fromPos={fromPos} $toPos={toPos} />;
  }
  return <LinkVertical $fromPos={fromPos} />;
}

const MemoizedSkillLink = React.memo(SkillLink);
export default MemoizedSkillLink;
