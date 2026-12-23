import { useAtomValue } from 'jotai';

import { isChatLoaderVisibleState } from 'src/store/chat';

import * as Styled from './styles';

const CELLS = [0, 1, 2, 3, 4];

/** Five cells, one lit at a time, until the answer starts. */
function Waiting() {
  const isVisible = useAtomValue(isChatLoaderVisibleState);
  if (!isVisible) return null;

  return (
    <Styled.Waiting aria-hidden="true">
      {CELLS.map((cell) => (
        <i key={cell} style={{ animationDelay: `calc(var(--d-wait) * ${String(cell / CELLS.length)})` }} />
      ))}
    </Styled.Waiting>
  );
}

export default Waiting;
