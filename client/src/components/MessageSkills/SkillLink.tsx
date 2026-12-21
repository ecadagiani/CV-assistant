import { useEffect } from 'react';

import { LinkDiagonal, LinkVertical } from './styles';
import { getSkillCoord } from './utils';

/**
 * A line between two cells of the grid: vertical, or diagonal downward.
 * Any other link of the data is not drawn, so that the rest of the grid still renders.
 */
function SkillLink({ from, to }: { from: string; to: string }) {
  const fromPos = getSkillCoord(from);
  const toPos = getSkillCoord(to);

  const isVertical = fromPos.x === toPos.x;
  const isDiagonal = fromPos.y < toPos.y && fromPos.x !== toPos.x;
  const isValid = isVertical || isDiagonal;

  useEffect(
    function reportInvalidLink() {
      if (!isValid)
        console.error(`SkillLink: the link from ${from} to ${to} is neither vertical nor diagonal downward`);
    },
    [from, isValid, to],
  );

  if (!isValid) return null;
  if (isDiagonal) {
    return <LinkDiagonal $fromPos={fromPos} $toPos={toPos} />;
  }
  return <LinkVertical $fromPos={fromPos} />;
}

export default SkillLink;
