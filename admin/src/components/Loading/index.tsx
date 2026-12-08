import { Center, Loader } from '@mantine/core';

/**
 * A spinner for a region whose content is on its way.
 */
function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <Center aria-label={label} py="xl" role="status">
      <Loader size="sm" />
    </Center>
  );
}

export default Loading;
