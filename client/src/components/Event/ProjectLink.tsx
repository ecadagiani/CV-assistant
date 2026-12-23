import { useTranslation } from 'react-i18next';

import Glyph from 'src/components/Glyph';
import HiddenText from 'src/components/HiddenText';

import * as Styled from './styles';

/** The site of a project, by its host name, in a tab of its own. */
function ProjectLink({ href }: { href: string }) {
  const { t } = useTranslation();
  if (!URL.canParse(href)) return null;
  return (
    <Styled.Link href={href} rel="noreferrer" target="_blank">
      {new URL(href).host.replace(/^www\./, '')}
      <HiddenText> {t('(new tab)')}</HiddenText>
      <Glyph name="external" />
    </Styled.Link>
  );
}

export default ProjectLink;
