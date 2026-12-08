import debounce from 'debounce';
import { useState } from 'react';

function useMessageDate() {
  const [displayDate, setDisplayDate] = useState(false);

  const [toggleDate] = useState(() =>
    debounce(
      () => {
        setDisplayDate((v) => !v);
      },
      300,
      { immediate: true },
    ),
  );
  return { displayDate, toggleDate };
}

export default useMessageDate;
