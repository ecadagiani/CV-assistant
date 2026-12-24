import type { ReactNode } from 'react';

import type { AnyResourceDescriptor } from 'src/resources';

import { routeHref } from 'src/hooks/useRoute';
import Button from 'src/ui/Button';
import ConfirmButton from 'src/ui/ConfirmButton';

type Props = {
  activeFilters: number;
  /** The bulk delete button, when the resource can be removed. */
  bulkDeleteButton: ReactNode;
  descriptor: AnyResourceDescriptor;
  /** Called with a message when an action of the descriptor succeeded. */
  onActionDone: (text: string) => void;
  onToggleFilters: () => void;
};

/**
 * The buttons above a list: the filters, the actions of the resource, the bulk delete, then "New".
 */
function ListActions({ activeFilters, bulkDeleteButton, descriptor, onActionDone, onToggleFilters }: Props) {
  return (
    <>
      <Button onClick={onToggleFilters}>{activeFilters > 0 ? `Filters (${String(activeFilters)})` : 'Filters'}</Button>
      {descriptor.actions?.map((action) => (
        <ConfirmButton
          confirm={action.confirm}
          confirmLabel={action.label}
          key={action.label}
          label={action.label}
          onConfirm={async () => {
            await action.run();
            onActionDone(`${action.label}: started.`);
          }}
        />
      ))}
      {bulkDeleteButton}
      {descriptor.canCreate && (
        <Button href={routeHref({ page: 'new', resource: descriptor.name })} variant="primary">
          New
        </Button>
      )}
    </>
  );
}

export default ListActions;
