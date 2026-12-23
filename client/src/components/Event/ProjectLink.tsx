import Glyph from 'src/components/Glyph';
import TextLink from 'src/components/Markdown/TextLink';

import * as Styled from './styles';

/** The site of a project, by its host name, in a tab of its own. */
function ProjectLink({ href }: { href: string }) {
  if (!URL.canParse(href)) return null;
  return (
    <TextLink href={href}>
      {new URL(href).host.replace(/^www\./, '')}
      <Styled.ExternalSign>
        <Glyph name="external" />
      </Styled.ExternalSign>
    </TextLink>
  );
}

export default ProjectLink;
