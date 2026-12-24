import type { AnyResourceDescriptor } from 'src/resources/descriptor';

import { routeHref } from 'src/services/route';
import Button from 'src/ui/Button';
import ConfirmButton from 'src/ui/ConfirmButton';

import { deleteWarning } from './deleteWarning';

type ListActionsProps = {
  descriptor: AnyResourceDescriptor;
  filterCount: number;
  onActionStarted: (label: string) => void;
  onDeleteSelected: () => Promise<void>;
  onToggleFilters: () => void;
  selectedCount: number;
};

const withCount = (label: string, count: number) => (count > 0 ? `${label} (${count})` : label);

/** The buttons above a list. */
function ListActions({
  descriptor,
  filterCount,
  onActionStarted,
  onDeleteSelected,
  onToggleFilters,
  selectedCount,
}: ListActionsProps) {
  const { actions = [], canCreate, canDelete, deletionNote, label, name } = descriptor;
  return (
    <>
      <Button onClick={onToggleFilters}>{withCount('Filters', filterCount)}</Button>
      {actions.map((action) => (
        <ConfirmButton
          confirmLabel={action.label}
          key={action.label}
          label={action.label}
          onConfirm={async () => {
            await action.run();
            onActionStarted(action.label);
          }}
          warning={action.warning}
        />
      ))}
      {canDelete && (
        <ConfirmButton
          confirmLabel={`Delete ${selectedCount}`}
          danger
          disabled={selectedCount === 0}
          label={withCount('Delete selection', selectedCount)}
          onConfirm={onDeleteSelected}
          warning={deleteWarning(`${selectedCount} selected ${label.toLowerCase()}`, deletionNote)}
        />
      )}
      {canCreate && (
        <Button href={routeHref({ page: 'new', resource: name })} variant="primary">
          New
        </Button>
      )}
    </>
  );
}

export default ListActions;
