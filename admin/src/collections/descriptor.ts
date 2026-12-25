import type { AdminCollectionName, AdminDocuments, AdminShowDocuments } from '@cv-assistant/contract/admin.ts';
import type { Column } from 'src/ui/DataTable/types';
import type { FormInput } from 'src/utils/formValues';

/** A field in a section of the page of a document. */
export type SectionField<Doc> = {
  label: string;
  /** Its width on a wide screen, in columns out of 12: 4 by default. */
  span?: number;
  /** A value of the document, or an element for one that needs more than its text. */
  value: (doc: Doc) => unknown;
};

/** A field of the form that creates or edits a document. */
export type FormField = {
  /** The text of the field in a new document. */
  defaultValue?: string;
  /** A line of help. */
  description?: string;
  input: FormInput;
  label: string;
  /** The key of the value in the body that the API receives. */
  name: string;
  /** The choices of a select: the label of each value. */
  options?: Readonly<Record<string, string>>;
  required?: true;
};

/** An action on the whole collection, which runs once its warning is confirmed. */
export type CollectionAction = { label: string; run: () => Promise<unknown>; warning: string };

/**
 * A collection described as data: the columns of its list, the sections of a page, the fields of its form. The screens
 * of `features/collection` read it.
 */
export type CollectionDescriptor<Name extends AdminCollectionName> = {
  actions?: CollectionAction[];
  canCreate?: true;
  columns: Column<AdminDocuments[Name]>[];
  /** What a deletion takes along: "Its messages are deleted too." */
  deletionNote?: string;
  /** The labels of the filters that the API declares, by path. The list has those of the id and of the dates. */
  filterLabels?: Record<string, string>;
  /** The labels of the values of a filter, by path, then by value. */
  filterOptionLabels?: Record<string, Readonly<Record<string, string>>>;
  /** Without it, a document can be neither edited nor created. A creation also needs `canCreate`. */
  form?: FormField[];
  /** In the plural: "Bans". */
  label: string;
  name: Name;
  sections: { fields: SectionField<AdminShowDocuments[Name]>[]; title?: string }[];
  /** Names a document that has no title: "Ban". */
  singular: string;
  /** What names a document for a human, such as the key of a setting. */
  title?: (doc: AdminShowDocuments[Name]) => string | undefined;
};

/** The descriptor of any collection, as the screens see it. */
export type AnyCollectionDescriptor = CollectionDescriptor<AdminCollectionName>;
