import { useEffect, useState } from 'react';

// Returns `value`, but only after it stopped changing for `delay` ms.
// Used on search boxes so we don't call the API on every keystroke.
export default function useDebounce(value, delay = 400) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
