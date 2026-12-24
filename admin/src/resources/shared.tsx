/** What several collections show the same way. */
import type { Column } from 'src/ui/DataTable/types';

import DateCell from 'src/ui/DateCell';
import { formatDate } from 'src/utils/format';

import type { SectionField } from './descriptor';

type Timestamped = { createdAt?: string | undefined; updatedAt?: string | undefined };

/** The position of a row, for a list inside a page. */
export const ROW_NUMBER: Column<unknown> = { label: '#', numeric: true, value: (_item, index) => index + 1 };

export const TIMESTAMP_COLUMNS: Column<Timestamped>[] = [
  { label: 'Created at', sortBy: 'createdAt', value: (doc) => <DateCell value={doc.createdAt} /> },
  { label: 'Updated at', sortBy: 'updatedAt', value: (doc) => <DateCell value={doc.updatedAt} /> },
];

export const TIMESTAMP_FIELDS: SectionField<Timestamped>[] = [
  { label: 'Created at', span: 6, value: (doc) => formatDate(doc.createdAt) },
  { label: 'Updated at', span: 6, value: (doc) => formatDate(doc.updatedAt) },
];
