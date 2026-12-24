import type { AnyResourceDescriptor } from 'src/resources/descriptor';
import type { Route } from 'src/services/route';

import { useAdminQuery } from 'src/hooks/useAdminQuery';
import { documentPath } from 'src/services/api';
import { navigate, routeHref } from 'src/services/route';
import { showDocumentSchema } from 'src/services/schemas';
import Notice from 'src/ui/Notice';
import Page from 'src/ui/Page';
import QueryView from 'src/ui/QueryView';

import { documentTitle } from './documentTitle';
import { storedDrafts } from './drafts';
import ResourceForm from './ResourceForm';

type ResourceEditProps = {
  descriptor: AnyResourceDescriptor;
  id: string;
  /** The query of the list that the document was opened from, kept for the way back. */
  listQuery: undefined | URLSearchParams;
};

/** The form that edits a document. */
function ResourceEdit({ descriptor, id, listQuery }: ResourceEditProps) {
  const { form, label, name } = descriptor;
  const answer = useAdminQuery(documentPath(name, id), showDocumentSchema);

  if (!form) {
    return (
      <Page title={label}>
        <Notice tone="error">This collection cannot be edited.</Notice>
      </Page>
    );
  }
  const title = documentTitle(descriptor, id, answer.data);
  const documentPage: Route = { id, listQuery, page: 'show', resource: name };
  return (
    <Page back={{ href: routeHref(documentPage), label: title }} title={`Edit ${title}`}>
      <QueryView errorTitle="The document cannot load" query={answer}>
        {(doc) => (
          <ResourceForm
            cancelHref={routeHref(documentPage)}
            fields={form}
            onSaved={() => {
              navigate(documentPage);
            }}
            resource={name}
            stored={{ drafts: storedDrafts(form, doc), id }}
          />
        )}
      </QueryView>
    </Page>
  );
}

export default ResourceEdit;
