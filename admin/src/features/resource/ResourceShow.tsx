import type { AnyResourceDescriptor } from 'src/resources/descriptor';
import type { AdminShowDocument } from 'src/services/schemas';

import { useAdminQuery } from 'src/hooks/useAdminQuery';
import { adminFetch, documentPath } from 'src/services/api';
import { listRoute, navigate, routeHref } from 'src/services/route';
import { noContentSchema, showDocumentSchema } from 'src/services/schemas';
import Button from 'src/ui/Button';
import ConfirmButton from 'src/ui/ConfirmButton';
import DetailsItem from 'src/ui/DetailsItem';
import DetailsSection from 'src/ui/DetailsSection';
import Notice from 'src/ui/Notice';
import Page from 'src/ui/Page';
import Panel from 'src/ui/Panel';
import QueryView from 'src/ui/QueryView';
import Value from 'src/ui/Value';

import { deleteWarning } from './deleteWarning';
import { documentTitle } from './documentTitle';

type ResourceShowProps = {
  descriptor: AnyResourceDescriptor;
  id: string;
  /** The query of the list that the page was opened from: its way back, and where a deletion leads. */
  listQuery: undefined | URLSearchParams;
};

/** The sections of the descriptor, then the whole document as JSON. */
function DocumentDetails({ descriptor, doc }: { descriptor: AnyResourceDescriptor; doc: AdminShowDocument }) {
  return (
    <>
      {descriptor.sections.map(({ fields, title }, index) => (
        <DetailsSection key={title ?? index} title={title}>
          {fields.map(({ label, show, span }) => (
            <DetailsItem key={label} label={label} span={span}>
              <Value value={show(doc)} />
            </DetailsItem>
          ))}
        </DetailsSection>
      ))}
      <Panel title="JSON">
        <Value value={doc} />
      </Panel>
    </>
  );
}

/** The page of a document. */
function ResourceShow({ descriptor, id, listQuery }: ResourceShowProps) {
  const { canDelete, deletionNote, form, label, name } = descriptor;
  const path = documentPath(name, id);
  const answer = useAdminQuery(path, showDocumentSchema);
  const list = listRoute(name, listQuery);

  const deleteDocument = async () => {
    await adminFetch(path, noContentSchema, { method: 'DELETE' });
    navigate(list);
  };

  return (
    <Page
      actions={
        answer.data && (
          <>
            {canDelete && (
              <ConfirmButton
                confirmLabel="Delete"
                danger
                label="Delete"
                onConfirm={deleteDocument}
                warning={deleteWarning('this document', deletionNote)}
              />
            )}
            {form && (
              <Button href={routeHref({ id, listQuery, page: 'edit', resource: name })} variant="primary">
                Edit
              </Button>
            )}
          </>
        )
      }
      back={{ href: routeHref(list), label }}
      title={documentTitle(descriptor, id, answer.data)}
    >
      {answer.error?.status === 404 ? (
        <Notice title="This document does not exist" tone="error">
          {answer.error.message}
        </Notice>
      ) : (
        <QueryView errorTitle="The document cannot load" query={answer}>
          {(doc) => <DocumentDetails descriptor={descriptor} doc={doc} />}
        </QueryView>
      )}
    </Page>
  );
}

export default ResourceShow;
