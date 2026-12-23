import type { ReactNode } from 'react';

import { useTranslation } from 'react-i18next';

import type { EventSkill } from '@cv-assistant/contract/payloads.ts';

import Cells from 'src/components/Cells';
import Glyph from 'src/components/Glyph';
import Markdown from 'src/components/Markdown';

import * as Styled from './detailStyles';

/** One cell for each twentieth of the work. */
const CELLS_PER_WHOLE = 20;

function Share({ sign, skill: { name, usageRatio } }: { sign?: ReactNode; skill: EventSkill }) {
  const { i18n } = useTranslation();
  return (
    <>
      <Styled.ShareName>{name}</Styled.ShareName>{' '}
      <Styled.Amount>
        {!!usageRatio && (
          <>
            <Cells full={Math.max(1, Math.round(usageRatio * CELLS_PER_WHOLE))} />
            <Styled.Percentage>
              {new Intl.NumberFormat(i18n.language, { style: 'percent' }).format(usageRatio)}
            </Styled.Percentage>
          </>
        )}
        <Styled.Sign>{sign}</Styled.Sign>
      </Styled.Amount>
    </>
  );
}

/** How much of the work each skill took, with what it was used for, unfolded on demand. */
function Shares({ skills }: { skills: readonly EventSkill[] }) {
  return (
    <Styled.Shares>
      {skills.map((skill) => (
        <li key={skill.id}>
          {skill.text ? (
            <details>
              <summary>
                <Share
                  sign={
                    <>
                      <Glyph name="unfold" />
                      <Glyph name="fold" />
                    </>
                  }
                  skill={skill}
                />
              </summary>
              <Styled.ShareText>
                <Markdown text={skill.text} />
              </Styled.ShareText>
            </details>
          ) : (
            <Styled.Row>
              <Share skill={skill} />
            </Styled.Row>
          )}
        </li>
      ))}
    </Styled.Shares>
  );
}

export default Shares;
