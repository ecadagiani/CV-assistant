import type { AnyResourceDescriptor } from 'src/resources';

import useAdminQuery from 'src/hooks/useAdminQuery';
import { listRouteOf, navigate, routeHref } from 'src/hooks/useRoute';
import { documentTitle } from 'src/resources';
import { adminFetch } from 'src/services/api';
import { noContentSchema, showDocumentSchema } from 'src/services/schemas';
import Button from 'src/ui/Button';
import ConfirmButton from 'src/ui/ConfirmButton';
import { DetailsItem, DetailsSection } from 'src/ui/Details';
import JsonBlock from 'src/ui/JsonBlock';
import Loading from 'src/ui/Loading';
import Notice from 'src/ui/Notice';
import Page from 'src/ui/Page';
import Panel from 'src/ui/Panel';

type Props = {
  descriptor: AnyResourceDescriptor;
  id: string;
  /** The query of the list the page was opened from: its way back, and where a removal leads. */
  listQuery?: undefined | URLSearchParams;
};

/**
 * The page of a document: the sections of its descriptor, then the whole document as JSON.
 */
function ResourceShow({ descriptor, id, listQuery }: Props) {
  const { name } = descriptor;
  const path = `/${name}/${encodeURIComponent(id)}`;
  const doc = useAdminQuery(path, showDocumentSchema);
  // what a removal deletes besides the document
  const removeNote = descriptor.removeNote ? ` ${descriptor.removeNote}` : '';
  const listRoute = listRouteOf({ listQuery, resource: name });

  const remove = async () => {
    await adminFetch(path, noContentSchema, { method: 'DELETE' });
    navigate(listRoute);
  };

  const content = () => {
    if (doc.data) {
      const { data } = doc;
      return (
        <>
          {descriptor.sections.map((section, index) => (
            <DetailsSection key={section.title ?? index} title={section.title}>
              {section.fields.map((field) => (
                <DetailsItem key={field.label} label={field.label} span={field.span}>
                  {field.render(data)}
                </DetailsItem>
              ))}
            </DetailsSection>
          ))}
          <Panel title="JSON">
            <JsonBlock value={data} />
          </Panel>
        </>
      );
    }
    if (!doc.error) return <Loading />;
    return (
      <Notice
        actions={doc.error.status === 404 ? undefined : <Button onClick={doc.reload}>Try again</Button>}
        title={doc.error.status === 404 ? 'This document does not exist' : 'The document cannot load'}
        tone="error"
      >
        {doc.error.message}
      </Notice>
    );
  };

  return (
    <Page
      actions={
        doc.data && (
          <>
            {descriptor.canRemove && (
              <ConfirmButton
                confirm={`Do you really want to delete this document?${removeNote} This cannot be undone.`}
                confirmLabel="Delete"
                danger
                label="Delete"
                onConfirm={remove}
              />
            )}
            {descriptor.form && (
              <Button href={routeHref({ id, listQuery, page: 'edit', resource: name })} variant="primary">
                Edit
              </Button>
            )}
          </>
        )
      }
      back={{ href: routeHref(listRoute), label: descriptor.label }}
      title={documentTitle(descriptor, id, doc.data)}
    >
      {content()}
    </Page>
  );
}

export default ResourceShow;
