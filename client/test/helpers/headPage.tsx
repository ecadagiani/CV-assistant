/** The head in a small page, with the parts that it can look at. */
import { useRef } from 'react';

import Head from '../../src/controllers/Head/index.tsx';

export function HeadPage({ isReading = false }) {
  const footerRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  return (
    <main ref={pageRef}>
      <Head footerRef={footerRef} isReading={isReading} listRef={listRef} pageRef={pageRef} slotRef={slotRef} />
      <div ref={listRef} />
      <div ref={slotRef} />
      <dialog>
        <button type="button">Close</button>
      </dialog>
      <footer ref={footerRef}>
        <input style={{ fontSize: 16, padding: 0 }} />
      </footer>
    </main>
  );
}
