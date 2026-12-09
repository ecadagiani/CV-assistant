import type { SubmitEvent } from 'react';

import { useState } from 'react';

import type { AnyResourceDescriptor, FormField } from 'src/resources';

import Button from 'src/components/Button';
import Field from 'src/components/Field';
import Notice from 'src/components/Notice';
import Page from 'src/components/Page';
import Panel from 'src/components/Panel';
import { navigate } from 'src/hooks/useRoute';

import { buildBody } from './buildBody.ts';
import { saveDocument } from './saveDocument.ts';

type Props = {
  back: { href: string; label: string };
  descriptor: AnyResourceDescriptor;
  form: FormField[];
  /** Absent for a new document. */
  id?: string;
  /** The drafts the fields start from. */
  initial: Record<string, string>;
  /** The query of the list the document was opened from, kept on the way to its page after a save. */
  listQuery?: undefined | URLSearchParams;
  title: string;
};

/**
 * The fields of a form and their submit: POST for a new document, PATCH of the changed fields for an existing one.
 * A 400 shows each error of the API under its field.
 */
function FormEditor({ back, descriptor, form, id, initial, listQuery, title }: Props) {
  const [drafts, setDrafts] = useState(initial);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  // the message of a failed save, then the errors of paths that no field shows
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const { name } = descriptor;

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    const { body, errors } = buildBody(form, drafts, id === undefined ? undefined : initial);
    setFieldErrors(errors);
    setFormErrors([]);
    if (Object.keys(errors).length > 0) return;
    if (id !== undefined && Object.keys(body).length === 0) {
      navigate({ id, listQuery, page: 'show', resource: name });
      return;
    }
    setIsSaving(true);
    const outcome = await saveDocument(
      name,
      id,
      body,
      form.map((field) => field.name),
    );
    if (outcome.saved) {
      navigate({ id: outcome.id, listQuery, page: 'show', resource: name });
      return;
    }
    setFieldErrors(outcome.fieldErrors);
    setFormErrors(outcome.messages);
    setIsSaving(false);
  };

  return (
    <Page back={back} title={title}>
      <form noValidate onSubmit={(event) => void submit(event)}>
        <Panel
          footer={
            <>
              <Button href={back.href}>Cancel</Button>
              <Button isLoading={isSaving} type="submit" variant="primary">
                {id === undefined ? 'Create' : 'Save'}
              </Button>
            </>
          }
          narrow
        >
          {formErrors.length > 0 && (
            <Notice title="Not saved" tone="error">
              {formErrors.map((line) => (
                <div key={line}>{line}</div>
              ))}
            </Notice>
          )}
          {form.map((field) => (
            <Field
              description={field.description}
              error={fieldErrors[field.name]}
              input={field.input}
              key={field.name}
              label={field.label}
              onChange={(value) => {
                setDrafts({ ...drafts, [field.name]: value });
                setFieldErrors(Object.fromEntries(Object.entries(fieldErrors).filter(([path]) => path !== field.name)));
              }}
              options={field.options}
              required={field.required === true}
              value={drafts[field.name] ?? ''}
            />
          ))}
        </Panel>
      </form>
    </Page>
  );
}

export default FormEditor;
