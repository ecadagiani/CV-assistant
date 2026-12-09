import type { ReactNode } from 'react';

import type { AdminDocuments, AdminResourceName, AdminShowDocuments } from '@cv-assistant/contract/admin.ts';
import type { Column } from 'src/components/DataTable';
import type { FormInput } from 'src/utils/formValues';

export type ResourceGroup = 'configuration' | 'data' | 'llm';

/** A field of the create and edit form; `name` is the key of the write body. */
export type FormField = {
  /** The draft of a new document, as text: 'true' for a switch on. Empty by default. */
  defaultValue?: string;
  /** How the value is read, under the label: "JSON, a number, true or false, else text". */
  description?: string;
  input: FormInput;
  label: string;
  name: string;
  /** The choices of a select, each value with its label, in their order: { IP: 'IP address' }. */
  options?: Readonly<Record<string, string>>;
  /** The API refuses the document without it: an empty draft stops the submit with "Required". */
  required?: true;
};

/** A button of the list page, run after its warning is confirmed. */
export type ResourceAction = { confirm: string; label: string; run: () => Promise<unknown> };

/**
 * What the generic screens show of a resource. Every field of a document may be missing (6 collections of 8 are
 * `strict: false`): each render accepts an absent value.
 */
export type ResourceDescriptor<Name extends AdminResourceName> = {
  actions?: ResourceAction[];
  canCreate?: true;
  canRemove?: true;
  /** The columns of the list, rendered from a list item: only the list fields of the resource are there. */
  columns: Column<AdminDocuments[Name]>[];
  /** The label of each list filter of GET /api/admin/meta, keyed by path; a filter without one shows its path. */
  filterLabels?: Record<string, string>;
  /** The labels of the values of an enum filter, keyed by path then value; a value without one shows as it is. */
  filterOptionLabels?: Record<string, Readonly<Record<string, string>>>;
  /** Absent: the resource is read-only. */
  form?: FormField[];
  group: ResourceGroup;
  /** Plural, for the menu and the list title: "Bans". */
  label: string;
  name: Name;
  /** What a removal deletes besides the document, added to the warning: "Its messages are deleted too." */
  removeNote?: string;
  /** The page of a document, rendered from GET /api/admin/:resource/:id, with its references populated. */
  sections: {
    fields: {
      label: string;
      render: (doc: AdminShowDocuments[Name]) => ReactNode;
      /** Width out of 12 columns on a wide screen: 4 by default. */
      span?: number;
    }[];
    title?: string;
  }[];
  /** For the title of a document without a name: "Ban". */
  singular: string;
  /**
   * What names a document for a human, for the title of its page and its form: a setting by its key. Absent, or
   * empty for a document, the title is the singular and the end of the id.
   */
  title?: (doc: AdminShowDocuments[Name]) => string | undefined;
};

/** The descriptor of a resource known at runtime only, as the generic screens use it. */
export type AnyResourceDescriptor = ResourceDescriptor<AdminResourceName>;
