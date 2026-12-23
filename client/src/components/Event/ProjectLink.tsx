import Glyph from 'src/components/Glyph';

import * as Styled from './styles';

/** The site of a project, by its host name, in a tab of its own. */
function ProjectLink({ href }: { href: string }) {
  if (!URL.canParse(href)) return null;
  return (
    <Styled.Link href={href} rel="noreferrer" target="_blank">
      {new URL(href).host.replace(/^www\./, '')}
      <Glyph name="external" />
    </Styled.Link>
  );
}

export default ProjectLink;
