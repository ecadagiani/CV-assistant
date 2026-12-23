import type { HeadInput } from 'src/head/types';

import * as Styled from './styles';

/** The host of the head: it covers the page with the wall that the head stands in front of. */
function HeadCanvas({ input }: { input: HeadInput }) {
  return <Styled.Host aria-hidden="true" data-activity={input.activity} style={{ background: input.palette.room }} />;
}

export default HeadCanvas;
