import { LinkDiagonal, LinkVertical } from './styles';
import { getSkillCoord } from './utils';

function SkillLink({ from, to }: { from: string; to: string }) {
  const fromPos = getSkillCoord(from);
  const toPos = getSkillCoord(to);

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

export default SkillLink;
