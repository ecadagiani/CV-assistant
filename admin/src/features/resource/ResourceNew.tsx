import type { AnyResourceDescriptor } from 'src/resources/descriptor';

import { listRoute, navigate, routeHref } from 'src/services/route';
import Notice from 'src/ui/Notice';
import Page from 'src/ui/Page';

import ResourceForm from './ResourceForm';

/** The form that creates a document. */
function ResourceNew({ descriptor }: { descriptor: AnyResourceDescriptor }) {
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
      <ResourceForm
        cancelHref={listHref}
        fields={form}
        onSaved={(id) => {
          navigate({ id, page: 'show', resource: name });
        }}
        resource={name}
      />
    </Page>
  );
}

export default ResourceNew;
