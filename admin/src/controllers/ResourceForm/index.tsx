import type { AnyResourceDescriptor, FormField } from 'src/resources';

import Button from 'src/components/Button';
import Loading from 'src/components/Loading';
import Notice from 'src/components/Notice';
import Page from 'src/components/Page';
import useAdminQuery from 'src/hooks/useAdminQuery';
import { routeHref } from 'src/hooks/useRoute';
import { documentTitle } from 'src/resources';
import { showDocumentSchema } from 'src/services/schemas';
import { readPath } from 'src/utils/format';
import { toDraft } from 'src/utils/formValues';

import FormEditor from './FormEditor.tsx';

type Props = {
  descriptor: AnyResourceDescriptor;
  id?: string;
  /** The query of the list the document was opened from, kept on the way back to its page. */
  listQuery?: undefined | URLSearchParams;
};
type EditProps = {
  descriptor: AnyResourceDescriptor;
  form: FormField[];
  id: string;
  listQuery?: undefined | URLSearchParams;
};

/** The drafts of a form, from a stored document or from the defaults of a new one. */
const draftsOf = (form: readonly FormField[], doc?: unknown): Record<string, string> =>
  Object.fromEntries(
    form.map((field) => [
      field.name,
      doc === undefined ? (field.defaultValue ?? '') : toDraft(field.input, readPath(doc, field.name)),
    ]),
  );

/**
 * Loads the document to edit, then shows its form with the stored values.
 */
function EditForm({ descriptor, form, id, listQuery }: EditProps) {
  const doc = useAdminQuery(`/${descriptor.name}/${encodeURIComponent(id)}`, showDocumentSchema);
  const name = documentTitle(descriptor, id, doc.data);
  const back = { href: routeHref({ id, listQuery, page: 'show', resource: descriptor.name }), label: name };

  if (doc.data)
    return (
      <FormEditor
        back={back}
        descriptor={descriptor}
        form={form}
        id={id}
        initial={draftsOf(form, doc.data)}
        listQuery={listQuery}
        title={`Edit ${name}`}
      />
    );
  return (
    <Page back={back} title={`Edit ${name}`}>
      {doc.error ? (
        <Notice actions={<Button onClick={doc.reload}>Try again</Button>} title="The document cannot load" tone="error">
          {doc.error.message}
        </Notice>
      ) : (
        <Loading />
      )}
    </Page>
  );
}

/**
 * The create or edit form of a document, with the fields of its descriptor.
 */
function ResourceForm({ descriptor, id, listQuery }: Props) {
  const { form } = descriptor;
  if (!form) {
    return (
      <Page title={descriptor.label}>
        <Notice tone="error">This collection cannot be edited.</Notice>
      </Page>
    );
  }
  if (id !== undefined) return <EditForm descriptor={descriptor} form={form} id={id} listQuery={listQuery} />;
  if (!descriptor.canCreate) {
    return (
      <Page title={descriptor.label}>
        <Notice tone="error">A document of this collection cannot be created here.</Notice>
      </Page>
    );
  }
  const back = {
    href: routeHref({ page: 'list', query: new URLSearchParams(), resource: descriptor.name }),
    label: descriptor.label,
  };
  return <FormEditor back={back} descriptor={descriptor} form={form} initial={draftsOf(form)} title="New" />;
}

export default ResourceForm;
