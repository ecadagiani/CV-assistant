import type { AnyCollectionDescriptor } from 'src/collections/descriptor';

import { listRoute, navigate, routeHref } from 'src/services/route';
import Notice from 'src/ui/Notice';
import Page from 'src/ui/Page';

import DocumentForm from './DocumentForm';

function DocumentNew({ descriptor }: { descriptor: AnyCollectionDescriptor }) {
  const { canCreate, form, label, name } = descriptor;
  const listHref = routeHref(listRoute(name));

  if (!form || !canCreate) {
    return (
      <Page title={label}>
        <Notice tone="error">A document of this collection cannot be created here.</Notice>
      </Page>
    );
  }
  return (
    <Page back={{ href: listHref, label }} title="New">
      <DocumentForm
        cancelHref={listHref}
        collection={name}
        fields={form}
        onSaved={(id) => {
          navigate({ collection: name, id, page: 'show' });
        }}
      />
    </Page>
  );
}

export default DocumentNew;
