import { useTranslation } from 'react-i18next';

import type { EventSkill } from '@cv-assistant/contract/payloads.ts';

import Cells from 'src/ui/Cells';
import Glyph from 'src/ui/Glyph';
import Markdown from 'src/ui/Markdown';

import * as Styled from './dialogStyles';

/** One cell is 5 % of the work. */
const NB_CELLS = 20;

/** A skill and its share of the work, in cells then in digits. */
function Share({ skill: { name, text, usageRatio } }: { skill: EventSkill }) {
  const { i18n } = useTranslation();
  return (
    <>
      <Styled.ShareName>{name}</Styled.ShareName>{' '}
      <Styled.Amount>
        {!!usageRatio && (
          <>
            <Cells full={Math.max(1, Math.round(usageRatio * NB_CELLS))} />
            <Styled.Percentage>
              {new Intl.NumberFormat(i18n.language, { style: 'percent' }).format(usageRatio)}
            </Styled.Percentage>
          </>
        )}
        <Styled.FoldSign>
          {text && (
            <>
              <Glyph name="unfold" />
              <Glyph name="fold" />
            </>
          )}
        </Styled.FoldSign>
      </Styled.Amount>
    </>
  );
}

/** How much of the work each skill took. What it was used for unfolds under it. */
function Shares({ skills }: { skills: readonly EventSkill[] }) {
  return (
    <Styled.Shares>
      {skills.map((skill) => (
        <li key={skill.id}>
          {skill.text ? (
            <details>
              <summary>
                <Share skill={skill} />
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
