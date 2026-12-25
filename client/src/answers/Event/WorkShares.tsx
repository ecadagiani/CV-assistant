import { useTranslation } from 'react-i18next';

import type { EventSkill } from '@cv-assistant/contract/payloads.ts';

import Cells from 'src/ui/Cells';
import Glyph from 'src/ui/Glyph';
import Markdown from 'src/ui/Markdown';

import * as Styled from './dialogStyles';

/** One cell is 5 % of the work. */
const CELL_COUNT = 20;

function WorkShare({ skill: { name, text, usageRatio } }: { skill: EventSkill }) {
  const { i18n } = useTranslation();
  return (
    <>
      <Styled.ShareName>{name}</Styled.ShareName>{' '}
      <Styled.Amount>
        {!!usageRatio && (
          <>
            <Cells full={Math.max(1, Math.round(usageRatio * CELL_COUNT))} />
            <Styled.Percentage>
              {new Intl.NumberFormat(i18n.language, { style: 'percent' }).format(usageRatio)}
            </Styled.Percentage>
          </>
        )}
        <Styled.FoldIcon>
          {text && (
            <>
              <Glyph name="unfold" />
              <Glyph name="fold" />
            </>
          )}
        </Styled.FoldIcon>
      </Styled.Amount>
    </>
  );
}

function WorkShares({ skills }: { skills: readonly EventSkill[] }) {
  return (
    <Styled.WorkShares>
      {skills.map((skill) => (
        <li key={skill.id}>
          {skill.text ? (
            <details>
              <summary>
                <WorkShare skill={skill} />
              </summary>
              <Styled.ShareText>
                <Markdown text={skill.text} />
              </Styled.ShareText>
            </details>
          ) : (
            <Styled.Row>
              <WorkShare skill={skill} />
            </Styled.Row>
          )}
        </li>
      ))}
    </Styled.WorkShares>
  );
}

export default WorkShares;
