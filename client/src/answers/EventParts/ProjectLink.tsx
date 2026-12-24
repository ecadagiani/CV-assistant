import Glyph from 'src/ui/Glyph';
import TextLink from 'src/ui/Markdown/TextLink';

import * as Styled from './cardStyles';

/** A link to the site of a project, named after its host. */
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
