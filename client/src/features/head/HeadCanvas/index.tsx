import { useEffect, useRef } from 'react';

import type { HeadEngine, HeadInput } from 'src/headEngine/types';

import { createHead } from 'src/headEngine';

import * as Styled from './styles';

/** Runs the engine of the head, which adds its own canvas to this element. */
function HeadCanvas({ input }: { input: HeadInput }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<HeadEngine>(null);

  useEffect(function startEngine() {
    if (!hostRef.current) return undefined;
    const engine = createHead(hostRef.current);
    engineRef.current = engine;
    return function stopEngine() {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(
    function updateEngine() {
      engineRef.current?.update(input);
    },
    [input],
  );

  return <Styled.Host aria-hidden="true" ref={hostRef} />;
}

export default HeadCanvas;
