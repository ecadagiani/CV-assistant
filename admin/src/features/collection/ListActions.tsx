import type { AnyCollectionDescriptor } from 'src/collections/descriptor';

import { routeHref } from 'src/services/route';
import Button from 'src/ui/Button';
import ConfirmButton from 'src/ui/ConfirmButton';

import { deleteWarning } from './deleteWarning';

type ListActionsProps = {
  descriptor: AnyCollectionDescriptor;
  filterCount: number;
  onActionStarted: (label: string) => void;
  onDeleteSelected: () => Promise<void>;
  onToggleFilters: () => void;
  selectedCount: number;
};

const withCount = (label: string, count: number) => (count > 0 ? `${label} (${count})` : label);

function ListActions({
  descriptor,
  filterCount,
  onActionStarted,
  onDeleteSelected,
  onToggleFilters,
  selectedCount,
}: ListActionsProps) {
  const { actions = [], canCreate, deletionNote, label, name } = descriptor;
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
      <ConfirmButton
        confirmLabel={`Delete ${selectedCount}`}
        danger
        disabled={selectedCount === 0}
        label={withCount('Delete selection', selectedCount)}
        onConfirm={onDeleteSelected}
        warning={deleteWarning(`the selected ${label.toLowerCase()} (${selectedCount})`, deletionNote)}
      />
      {canCreate && (
        <Button href={routeHref({ collection: name, page: 'new' })} variant="primary">
          New
        </Button>
      )}
    </>
  );
}

export default ListActions;
