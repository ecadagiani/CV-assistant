import styled, { css } from 'styled-components';

import { Notice } from 'src/controllers/Notices/styles';
import { BAND, NO_KEYBOARD, whenBandFits } from 'src/styles/band';
import { MEDIA } from 'src/styles/breakpoints';
import { notOnPaper } from 'src/styles/print';
import { stillPage } from 'src/styles/still';

/**
 * The page: the text beside the head or under it. The parts of the page read these properties:
 * --top-line, --inline-start, --inline-end: where the text can stand, between the edges and the notch of the screen.
 * --band-space: what the conversation keeps free above its first line. It follows the layout alone, so the width, and the
 *   height only where it crosses 30rem: a space that followed the height would move the text when a keyboard opens.
 * --text-bottom, --foot-gap: what stays free under the last line of the text, and between the replies and the input.
 */
export const Page = styled.main`
  --page-height: var(--app-height, 100dvh);
  --side: max(0px, (100vw - 100rem) / 2);
  --column: clamp(32.5rem, 56vw, 50rem);
  --top-line: max(24px, env(safe-area-inset-top) + 4px);
  --inline-start: max(var(--pad), env(safe-area-inset-left));
  --inline-end: var(--pad);
  --band-space: 6.25rem;
  --text-bottom: 34px;
  --foot-gap: 12px;
  --foot-bottom: max(36px, env(safe-area-inset-bottom) + 8px);

  position: absolute; /* in #root: fixed and shorter than the window, over a keyboard, it would color the bars of Safari */
  inset: var(--app-top, 0) 0 auto;
  height: var(--page-height);
  overflow: clip; /* not hidden, which lets a script or the focus scroll it: its parts are placed from its corner */
  container: page / size;
  background: var(--wall);

  @media ${MEDIA.short} {
    --column: clamp(25rem, 56vw, 50rem);
    --top-line: max(8px, env(safe-area-inset-top) + 4px);
    --text-bottom: 20px;
    --foot-gap: 4px;
    --foot-bottom: max(12px, env(safe-area-inset-bottom) + 8px);
  }

  @media ${MEDIA.stacked} {
    --side: 0px;
    --column: 100%;
    --inline-end: max(var(--pad), env(safe-area-inset-right));
    --band-space: 22.5rem;
    --text-bottom: 34px;
    --foot-gap: 12px;
    --foot-bottom: max(24px, env(safe-area-inset-bottom) + 8px);
  }

  @media ${MEDIA.phone} {
    --top-line: max(12px, env(safe-area-inset-top) + 4px);
    --band-space: 17.5rem;
    --foot-gap: 4px;
    --foot-bottom: max(20px, env(safe-area-inset-bottom) + 8px);
  }

  :root[data-keyboard] & {
    --foot-bottom: 8px;
  }

  ${stillPage}

  /* on paper, a plain text as long as the conversation: its parts leave their places over each other */
  @media print {
    position: static;
    height: auto;
    overflow: visible;
    container: none;
  }
`;

/** The text. Beside the head, the room fades into its plain color behind it, so that no edge crosses a line. */
export const Column = styled.div`
  position: absolute;
  inset: 0 auto 0 var(--side);
  display: grid;
  grid-template: minmax(0, 1fr) auto / minmax(0, 1fr);
  width: var(--column);

  @media ${MEDIA.side} {
    &::before {
      content: '';
      position: absolute;
      inset: 0 -80px 0 calc(-1 * var(--side));
      z-index: var(--z-ground);
      background: linear-gradient(
        to right,
        var(--ground) 74%,
        color-mix(in srgb, var(--ground) 96%, transparent) 77%,
        color-mix(in srgb, var(--ground) 84%, transparent) 80.5%,
        color-mix(in srgb, var(--ground) 66%, transparent) 84%,
        color-mix(in srgb, var(--ground) 40%, transparent) 88.5%,
        color-mix(in srgb, var(--ground) 18%, transparent) 92.5%,
        color-mix(in srgb, var(--ground) 5%, transparent) 96.5%,
        transparent
      );
      pointer-events: none;
    }
  }

  @media print {
    position: static;
    display: block;
    width: auto;

    &::before {
      display: none;
    }
  }
`;

/**
 * The conversation and the place of the head, both measured from the height that the foot leaves. They read:
 * --band: the height of the head above the text.
 * --veil-target: where the text starts to show, over the height of --fade. The veil of the conversation moves to it.
 * --veil-at-last-answer: the same for a visitor who is at the last answer. The scroll of the chat stops under it.
 *   Once they read far above, --veil-target alone goes up, for no line of text to move. For a layout, both do: its
 *   question starts at the top.
 * --covered: the end of the text, under a notice.
 */
export const ConversationArea = styled.div`
  position: relative;
  z-index: var(--z-text);
  min-height: 0;
  container: list / size;

  /* the ring of the conversation, which its own mask would hide */
  &:has(> :focus-visible) {
    outline: 2px solid var(--signal);
    outline-offset: -2px;
  }

  > * {
    --line-end: calc(var(--top-line) + var(--target));

    /* the space of the band also holds its fade and 4 px, so that nothing hides the first line of the conversation */
    --band: min(${BAND.height}, var(--band-space) - var(--fade) - 4px);
    --veil-at-last-answer: var(--line-end);
    --veil-target: var(--veil-at-last-answer);
    --fade: 28px;
    --covered: 0px;
  }

  :root[data-keyboard] & > * {
    --veil-at-last-answer: 0px;
  }

  @container page (height < 320px) {
    > * {
      --veil-at-last-answer: 0px;
    }
  }

  /* the name starts beside the language, or right under the head */
  ${Page}[data-arrival] & > * {
    --veil-at-last-answer: 0px;
    --fade: 4px;
  }

  ${Page}[data-arrival] &:has(+ * > ${Notice}:not(:empty)) > * {
    --covered: var(--target);
  }

  ${whenBandFits(css`
    ${NO_KEYBOARD} ${Page}:not([data-arrival], [data-reading='layout']) & > * {
      --veil-at-last-answer: var(--band);
    }

    ${NO_KEYBOARD} ${Page}[data-reading='farAbove'] & > * {
      --veil-target: var(--line-end);
    }

    /* the welcome is as high as the page, unless it does not fit: the head then has its smallest height */
    ${NO_KEYBOARD} ${Page}[data-arrival] & > * {
      --veil-at-last-answer: ${BAND.minHeight};
    }
  `)}

  @media print {
    container: none;

    /* the dialog takes its place */
    :root:has(dialog[open]) & {
      display: none;
    }
  }
`;

/** The place of the head: empty, it only gives the head its rectangle. On arrival, the welcome holds the one above it. */
export const HeadSlot = styled.div`
  --margin: max(56px, var(--page-height) * 0.14);

  position: absolute;
  top: var(--margin);
  left: 100%;
  width: calc(min(100vw, 100rem) - var(--column) - max(16px, env(safe-area-inset-right)));
  height: calc(var(--page-height) - 2 * var(--margin));
  pointer-events: none;

  @media ${MEDIA.stacked} {
    display: none;
  }

  ${whenBandFits(css`
    /* the head folds behind a dialog, which is in the body and not in the page */
    ${NO_KEYBOARD}:not(:has(dialog[open])) ${Page}:not([data-arrival], [data-reading]) & {
      --slot-top: max(${BAND.above}, env(safe-area-inset-top));

      display: block;
      inset: var(--slot-top) calc(var(--inline-end) + 8rem) auto calc(var(--inline-start) + 8rem);
      width: auto;
      height: calc(var(--band) - var(--slot-top) - ${BAND.under});

      /* between the name and the language */
      @media ${MEDIA.phone} {
        inset-inline: 7.625rem 5.5rem;
      }
    }
  `)}

  @media (forced-colors: active), print {
    display: none;
  }
`;

/** As high as the top line, which it follows: in a low page, the menu of the input goes over the language. */
export const Footer = styled.footer`
  position: relative;
  z-index: var(--z-line);
  min-width: 0;
  padding: 0 var(--inline-end) var(--foot-bottom) var(--inline-start);

  @container page (height < 320px) {
    padding-bottom: 8px;
  }

  > * {
    max-width: 40rem;
  }

  ${notOnPaper}
`;
