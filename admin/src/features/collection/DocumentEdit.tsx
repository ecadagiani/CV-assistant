import type { AnyCollectionDescriptor } from 'src/collections/descriptor';
import type { Route } from 'src/services/route';

import { useAdminQuery } from 'src/hooks/useAdminQuery';
import { documentPath } from 'src/services/api';
import { navigate, routeHref } from 'src/services/route';
import { showDocumentSchema } from 'src/services/schemas';
import Notice from 'src/ui/Notice';
import Page from 'src/ui/Page';
import QueryView from 'src/ui/QueryView';

import DocumentForm from './DocumentForm';
import { documentTitle } from './documentTitle';
import { toDrafts } from './drafts';

type DocumentEditProps = {
  descriptor: AnyCollectionDescriptor;
  id: string;
  /** The query of the list that the document was opened from, kept for the way back. */
  listQuery: undefined | URLSearchParams;
};

function DocumentEdit({ descriptor, id, listQuery }: DocumentEditProps) {
  const { form, label, name } = descriptor;
  const documentQuery = useAdminQuery(documentPath(name, id), showDocumentSchema);

  if (!form) {
    return (
      <Page title={label}>
        <Notice tone="error">This collection cannot be edited.</Notice>
      </Page>
    );
  }
  const title = documentTitle(descriptor, id, documentQuery.data);
  const documentRoute: Route = { collection: name, id, listQuery, page: 'show' };
  return (
    <Page back={{ href: routeHref(documentRoute), label: title }} title={`Edit ${title}`}>
      <QueryView errorTitle="The document cannot load" query={documentQuery}>
        {(doc) => (
          <DocumentForm
            cancelHref={routeHref(documentRoute)}
            collection={name}
            fields={form}
            onSaved={() => {
              navigate(documentRoute);
            }}
            stored={{ drafts: toDrafts(form, doc), id }}
          />
        )}
      </QueryView>
    </Page>
  );
}

export default DocumentEdit;
