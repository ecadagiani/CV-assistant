import type { SubmitEvent } from 'react';

import { useState } from 'react';

import type { AdminCollectionName } from '@cv-assistant/contract/admin.ts';
import type { FormField } from 'src/collections/descriptor';

import Button from 'src/ui/Button';
import Field from 'src/ui/Field';
import Notice from 'src/ui/Notice';
import Panel from 'src/ui/Panel';

import type { Drafts } from './drafts';
import type { FormErrors } from './saveDocument';

import { buildBody, newDrafts } from './drafts';
import { saveDocument, toFormErrors } from './saveDocument';

type DocumentFormProps = {
  cancelHref: string;
  collection: AdminCollectionName;
  fields: readonly FormField[];
  /** Receives the id of the saved document. */
  onSaved: (id: string) => void;
  /** The document to edit, and the texts that its fields start from. Without it, the form creates one. */
  stored?: { drafts: Drafts; id: string };
};

/** The fields of a document. A refused save says what to correct, under each field or above them all. */
function DocumentForm({ cancelHref, collection, fields, onSaved, stored }: DocumentFormProps) {
  const [drafts, setDrafts] = useState(stored?.drafts ?? newDrafts(fields));
  const [isSaving, setIsSaving] = useState(false);
  // kept with the drafts it was about: the error of a field shows until the field changes
  const [refusal, setRefusal] = useState<{ drafts: Drafts; errors: FormErrors }>();
  const id = stored?.id;

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    const result = buildBody(fields, drafts, stored?.drafts);
    if ('errors' in result) {
      setRefusal({ drafts, errors: { fields: result.errors, messages: [] } });
      return;
    }

    setRefusal(undefined);
    setIsSaving(true);
    try {
      onSaved(await saveDocument(collection, result.body, id));
    } catch (failure) {
      setRefusal({ drafts, errors: toFormErrors(failure, fields) });
      setIsSaving(false);
    }
  };

  const messages = refusal?.errors.messages ?? [];
  const fieldError = (name: string) =>
    refusal?.drafts[name] === drafts[name] ? refusal?.errors.fields[name] : undefined;

  return (
    <form noValidate onSubmit={(event) => void submit(event)}>
      <Panel
        footer={
          <>
            <Button href={cancelHref}>Cancel</Button>
            <Button isLoading={isSaving} type="submit" variant="primary">
              {stored ? 'Save' : 'Create'}
            </Button>
          </>
        }
        narrow
      >
        {messages.length > 0 && (
          <Notice title="Not saved" tone="error">
            {messages.map((message) => (
              <div key={message}>{message}</div>
            ))}
          </Notice>
        )}
        {fields.map(({ description, input, label, name, options, required }) => (
          <Field
            description={description}
            error={fieldError(name)}
            input={input}
            key={name}
            label={label}
            onChange={(value) => {
              setDrafts({ ...drafts, [name]: value });
            }}
            options={options}
            required={required}
            value={drafts[name] ?? ''}
          />
        ))}
      </Panel>
    </form>
  );
}

export default DocumentForm;
