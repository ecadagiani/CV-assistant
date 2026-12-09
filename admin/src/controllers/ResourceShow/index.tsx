import type { AnyResourceDescriptor } from 'src/resources';

import Button from 'src/components/Button';
import ConfirmButton from 'src/components/ConfirmButton';
import { DetailsItem, DetailsSection } from 'src/components/Details';
import JsonBlock from 'src/components/JsonBlock';
import Loading from 'src/components/Loading';
import Notice from 'src/components/Notice';
import Page from 'src/components/Page';
import Panel from 'src/components/Panel';
import useAdminQuery from 'src/hooks/useAdminQuery';
import { navigate, routeHref } from 'src/hooks/useRoute';
import { adminFetch } from 'src/services/api';
import { noContentSchema, showDocumentSchema } from 'src/services/schemas';

type Props = { descriptor: AnyResourceDescriptor; id: string };

/**
 * The page of a document: the sections of its descriptor, then the whole document as JSON.
 */
function ResourceShow({ descriptor, id }: Props) {
  const { name } = descriptor;
  const path = `/${name}/${encodeURIComponent(id)}`;
  const doc = useAdminQuery(path, showDocumentSchema);
  // what a removal deletes besides the document
  const removeNote = descriptor.removeNote ? ` ${descriptor.removeNote}` : '';
  const listHref = routeHref({ page: 'list', query: new URLSearchParams(), resource: name });

  const remove = async () => {
    await adminFetch(path, noContentSchema, { method: 'DELETE' });
    navigate({ page: 'list', query: new URLSearchParams(), resource: name });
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
              <Button href={routeHref({ id, page: 'edit', resource: name })} variant="primary">
                Edit
              </Button>
            )}
          </>
        )
      }
      back={{ href: listHref, label: descriptor.label }}
      title={id}
    >
      {content()}
    </Page>
  );
}

export default ResourceShow;
