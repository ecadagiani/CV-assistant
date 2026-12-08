import type { ReactNode } from 'react';

import type { AnyResourceDescriptor } from 'src/resources';

import Button from 'src/components/Button';
import ConfirmButton from 'src/components/ConfirmButton';
import { routeHref } from 'src/hooks/useRoute';

type Props = {
  activeFilters: number;
  descriptor: AnyResourceDescriptor;
  /** Called with a message when an action of the descriptor succeeded. */
  onActionDone: (text: string) => void;
  onToggleFilters: () => void;
  /** The bulk delete button, when the resource can be removed. */
  removeSelection: ReactNode;
};

/**
 * The buttons above a list: the filters, the actions of the resource, the bulk delete, then "New".
 */
function ListActions({ activeFilters, descriptor, onActionDone, onToggleFilters, removeSelection }: Props) {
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
      {removeSelection}
      {descriptor.canCreate && (
        <Button href={routeHref({ page: 'new', resource: descriptor.name })} variant="primary">
          New
        </Button>
      )}
    </>
  );
}

export default ListActions;
