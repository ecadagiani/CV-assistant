import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { SkillCategory } from '@cv-assistant/contract/payloads.ts';

import * as Styled from './cardStyles';
import { findLinksInRow, placeSkills, toLines } from './coordinates';
import LinkLine from './LinkLine';
import Readout from './Readout';
import Skill from './Skill';

/** The skills of a category on their grid, and the detail of the one that the visitor picks. */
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

  const placedSkills = placeSkills(skills, flippedCells);
  const nbColumns = 1 + Math.max(...placedSkills.map(({ position }) => position.column));
  const nbRows = 1 + Math.max(...placedSkills.map(({ position }) => position.row));

  return (
    <>
      <Styled.Header>
        <Styled.Title>{title}</Styled.Title>
        <Styled.Legend aria-hidden="true">{t('5 cells = mastery')}</Styled.Legend>
      </Styled.Header>
      <Styled.Grid style={{ '--columns': nbColumns, '--rows': nbRows }}>
        {toLines(links).map((line) => (
          <LinkLine key={Object.values(line).join(' ')} line={line} />
        ))}
        {placedSkills.map((skill) => (
          <Skill
            isPicked={skill.cell === pickedCell}
            key={skill.cell}
            onFlip={() => {
              const others = flippedCells.filter((cell) => cell !== skill.cell);
              setFlippedCells(skill.isFlipped ? others : [...others, skill.cell]);
            }}
            onPick={() => {
              setPickedCell(skill.cell);
            }}
            skill={skill}
          />
        ))}
      </Styled.Grid>
      <Readout picked={placedSkills.find(({ cell }) => cell === pickedCell)} skills={placedSkills} />
    </>
  );
}

export default SkillCard;
