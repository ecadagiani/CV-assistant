/**
 * Renders shared by the descriptors. Every field of a document may be missing: each render shows a dash for it.
 */
import type { AdminResourceName } from '@cv-assistant/contract/admin.ts';
import type { Column } from 'src/components/DataTable';

import CellDate from 'src/components/CellDate';
import CellText from 'src/components/CellText';
import IdLink from 'src/components/IdLink';
import JsonBlock from 'src/components/JsonBlock';
import Link from 'src/components/Link';
import LongText from 'src/components/LongText';
import { routeHref } from 'src/hooks/useRoute';
import { EMPTY, formatDate, formatValue } from 'src/utils/format';

type Timestamped = { createdAt?: string | undefined; updatedAt?: string | undefined };

/** A link to the page of a referenced document, with its id as text. */
export function referenceLink(resource: AdminResourceName, id: string | undefined) {
  if (!id) return EMPTY;
  return <Link href={routeHref({ id, page: 'show', resource })}>{id}</Link>;
}

/** The links to several referenced documents, one per line. */
export function referenceLinks(resource: AdminResourceName, ids: readonly string[] | undefined) {
  if (!ids?.length) return EMPTY;
  return ids.map((id) => <div key={id}>{referenceLink(resource, id)}</div>);
}

/** referenceLink in a table cell: the end of the id, on one line. */
export function referenceCell(resource: AdminResourceName, id: string | undefined) {
  if (!id) return EMPTY;
  return <IdLink href={routeHref({ id, page: 'show', resource })} id={id} />;
}

/** A date in a table cell: compact, on one line, the full date in its tooltip. */
export function dateCell(value: null | string | undefined) {
  return <CellDate value={value} />;
}

/** A value of any type on a page: an object as indented JSON, a dash for an empty array, anything else as text. */
export function jsonValue(value: unknown) {
  if (Array.isArray(value) && value.length === 0) return EMPTY;
  if (typeof value === 'object' && value !== null && Object.keys(value).length > 0) return <JsonBlock value={value} />;
  return formatValue(value);
}

/** A value of any type in a cell, cut after two lines: a long text, an object as compact JSON. */
export function cellText(value: unknown) {
  const text = formatValue(value);
  return text === EMPTY ? text : <CellText text={text} />;
}

/** A text of any length on a page, folded past a few lines. */
export function longText(value: string | undefined, { monospace = false } = {}) {
  return value ? <LongText monospace={monospace} text={value} /> : EMPTY;
}

/** The length of a list of references, such as the messages of a conversation. */
export function countOf(list: readonly unknown[] | undefined) {
  return list ? list.length : EMPTY;
}

/** The labels of the filters that most resources share. */
export const COMMON_FILTER_LABELS = { _id: 'ID', createdAt: 'Created at', updatedAt: 'Updated at' };

/** The last columns of most lists: when the document was created and last updated. */
export const TIMESTAMP_COLUMNS: Column<Timestamped>[] = [
  { header: 'Created at', render: (doc) => dateCell(doc.createdAt), sortBy: 'createdAt' },
  { header: 'Updated at', render: (doc) => dateCell(doc.updatedAt), sortBy: 'updatedAt' },
];

/** The dates of a document on its page. */
export function timestampFields(span?: number) {
  return [
    { label: 'Created at', render: (doc: Timestamped) => formatDate(doc.createdAt), ...(span && { span }) },
    { label: 'Updated at', render: (doc: Timestamped) => formatDate(doc.updatedAt), ...(span && { span }) },
  ];
}
