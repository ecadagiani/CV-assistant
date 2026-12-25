import Glyph from 'src/ui/Glyph';
import TextLink from 'src/ui/Markdown/TextLink';

import * as Styled from './cardStyles';

/** A link to the site of a project, named after its host. */
function ProjectLink({ href }: { href: string }) {
  if (!URL.canParse(href)) return null;
  return (
    <TextLink href={href}>
      {new URL(href).host.replace(/^www\./, '')}
      <Styled.ExternalIcon>
        <Glyph name="external" />
      </Styled.ExternalIcon>
    </TextLink>
  );
}

export default ProjectLink;
