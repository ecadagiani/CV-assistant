import { Center, Loader } from '@mantine/core';

/** A spinner in place of what is on its way. */
function Loading({ label = 'Loading' }: { label?: string | undefined }) {
  return (
    <Center aria-label={label} py="xl" role="status">
      <Loader size="sm" />
    </Center>
  );
}

export default Loading;
