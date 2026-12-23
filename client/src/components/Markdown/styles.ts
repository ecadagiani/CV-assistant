import styled, { css } from 'styled-components';

import { linkStyle } from 'src/styles/link';

const listStyle = css`
  ul,
  ol {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
    padding: 0;

    /* not "none", for which Safari no longer calls it a list */
    list-style-type: '';
  }

  li {
    position: relative;
    padding-inline-start: 2ch;

    > :is(blockquote, div, ol, p:not(:first-child), ul) {
      margin-top: 4px;
    }

    > [data-depth] {
      margin-block: 0;
    }
  }

  ul > li::before {
    content: '';
    position: absolute;
    inset-inline-start: 0;
    top: calc(0.5lh - 3px);
    width: 6px;
    height: 6px;
    border: 1px solid;
    background: currentcolor;
    forced-color-adjust: none;
  }

  li ul > li::before {
    background: none;
  }

  ol > li {
    padding-inline-start: 4ch;

    /*
      The counter of the browser: it starts at the number that the text gives to the first item. It floats in the room on
      its left, and a long one, such as a year, pushes the first line.
    */
    &::before {
      content: counter(list-item) '.';
      float: inline-start;
      min-width: 4ch;
      margin-inline-start: -4ch;
      padding-inline-end: 1ch;
    }
  }
`;

const titleStyle = css`
  h3,
  h4,
  h5,
  h6 {
    margin-block: 0.5lh -0.5lh;
    font-size: inherit;
    text-wrap: var(--title-wrap, balance);
  }

  [data-depth='1'] {
    margin-block: 0.75lh 0;
    font-size: var(--t-title);
    line-height: var(--t-title-line);
  }
`;

export const Text = styled.div`
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.75lh;
  overflow-wrap: break-word;

  ${titleStyle}
  ${listStyle}

  > :first-child {
    margin-top: 0;
  }

  /* more text comes. The cell takes no room: it does not go to a line of its own, and nothing moves when it leaves */
  [data-last-line]::after {
    content: '';
    display: inline-block;
    width: var(--cell-small);
    height: var(--cell-small);
    margin-inline: 6px calc(-6px - var(--cell-small));
    background: var(--signal);
    forced-color-adjust: none;
  }

  strong {
    font-weight: 700;
  }

  /* the font has no italic */
  em {
    font-style: normal;
  }

  blockquote {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.75lh;
    padding-inline-start: 2ch;
    border-inline-start: 2px solid var(--ink-2);
    color: var(--ink-2);
  }

  code {
    padding: 0.1em 0.4ch;
    background: color-mix(in srgb, var(--ink) 10%, transparent);

    /* a little ahead of a text that steps back, which this ground would make too pale on a dark phone */
    color: color-mix(in srgb, var(--ink-1) 25%, var(--ink));
    font: inherit;
    overflow-wrap: anywhere;
  }

  hr {
    position: relative;
    overflow: visible; /* Chromium hides what is out of a rule */
    width: 100%;
    border: 0;
    border-top: 1px solid var(--rule);

    /* at the end of the line, on it */
    &[data-last-line]::after {
      position: absolute;
      inset: calc(var(--cell-small) / -2) 0 auto auto;
      margin: 0;
    }
  }
`;

export const CodeFrame = styled.div`
  overflow-x: auto;
  border: 1px solid var(--rule);
  background: var(--panel);
`;

export const CodeLines = styled.pre`
  width: fit-content;
  min-width: 100%;
  padding: 12px 16px;
  font: inherit;
  font-size: var(--t-ui);
  line-height: var(--t-ui-line);

  code {
    padding: 0;
    background: none;
    color: inherit;
  }

  @media print {
    white-space: pre-wrap;
  }
`;

export const TableBox = styled.div`
  overflow-x: auto;

  /* room for the ring of a link in the first column, which the box would cut */
  margin-inline-start: -4px;
  padding-inline-start: 4px;
`;

export const Table = styled.table`
  /* the columns share the width, whatever the rows hold: the ones that are read do not move when another one comes */
  table-layout: fixed;
  width: 100%;
  border-collapse: collapse;
  font-size: var(--t-ui);
  line-height: var(--t-ui-line);

  thead {
    border-bottom: 1px solid var(--ink-2);
  }

  tbody > tr + tr {
    border-top: 1px solid var(--rule);
  }

  th,
  td {
    /* on the right, also the room of the cell that ends a text being written */
    padding: 8px 2ch 8px 0;
    text-align: start;
    vertical-align: top;
  }

  /*
    The least that a column takes: past it, the table is wider than its box. On a phone three of them fit, and a fourth
    one starts in view, which tells that there is more.
  */
  th {
    width: 14ch;
    font-weight: 700;
    vertical-align: bottom;

    /* a sheet of paper does not scroll */
    @media print {
      width: auto;
    }
  }
`;

export const Link = styled.a`
  position: relative; /* for its hidden text */

  ${linkStyle}
`;

export const IntentLink = styled.button`
  display: inline;
  padding: 0;
  border: 0;
  background: none;
  text-align: start;

  ${linkStyle}
`;
