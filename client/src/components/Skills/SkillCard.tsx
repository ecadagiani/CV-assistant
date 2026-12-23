import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { SkillCategory } from '@cv-assistant/contract/payloads.ts';

import * as Styled from './cardStyles';
import { byPosition, findLinksInRow, toLines, toPosition } from './coordinates';
import Readout from './Readout';
import Skill from './Skill';

/** The skills of a category on their grid, and the detail of the one that the visitor points at. */
function SkillCard({ category: { links, skills }, title }: { category: SkillCategory; title: string }) {
  const { t } = useTranslation();
  const [pickedCell, setPickedCell] = useState<null | string>(null);
  const [flippedCells, setFlippedCells] = useState<readonly string[]>([]);

  useEffect(
    function reportLinksInRow() {
      for (const { from, to } of findLinksInRow(links)) {
        console.error(`The skill link from ${from} to ${to} is not drawn: both are on one row`);
      }
    },
    [links],
  );

  const cells = Object.entries(skills)
    .map(([cell, { item, variant }]) => {
      const isFlipped = !!variant && flippedCells.includes(cell);
      const [face, back] = isFlipped ? [variant, item] : [item, variant];
      return { back, cell, face, isFlipped, position: toPosition(cell) };
    })
    .toSorted((a, b) => byPosition(a.position, b.position));
  const nbColumns = 1 + Math.max(...cells.map(({ position }) => position.column));
  const nbRows = 1 + Math.max(...cells.map(({ position }) => position.row));

  return (
    <>
      <Styled.Header>
        <Styled.Title>{title}</Styled.Title>
        <Styled.Legend aria-hidden="true">{t('5 cells = mastery')}</Styled.Legend>
      </Styled.Header>
      <Styled.Grid style={{ '--columns': nbColumns, '--rows': nbRows }}>
        {toLines(links).map(({ across, column, down, goesLeft, row }) => (
          <Styled.Line
            $isSlanted={across > 0}
            aria-hidden="true"
            key={`${column} ${row} ${across} ${down} ${goesLeft}`}
            style={{ '--across': across, '--column': column, '--down': down, '--row': row }}
          >
            <line x1={goesLeft ? '100%' : 0} x2={goesLeft || across === 0 ? 0 : '100%'} y1="0" y2="100%" />
          </Styled.Line>
        ))}
        {cells.map(({ back, cell, face, isFlipped, position }) => (
          <Skill
            back={back}
            face={face}
            isFlipped={isFlipped}
            isMain={!!skills[cell]?.item.highlight}
            isPicked={cell === pickedCell}
            key={cell}
            onFlip={() => {
              setFlippedCells(isFlipped ? flippedCells.filter((other) => other !== cell) : [...flippedCells, cell]);
            }}
            onPick={() => {
              setPickedCell(cell);
            }}
            position={position}
          />
        ))}
      </Styled.Grid>
      <Readout picked={cells.find(({ cell }) => cell === pickedCell)} sides={cells} />
    </>
  );
}

export default SkillCard;
