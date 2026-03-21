import { useEffect, useState } from 'react';

type QueryState<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
};

export function useApiQuery<T>(queryFn: () => Promise<T>, deps: ReadonlyArray<unknown> = []) {
  const [state, setState] = useState<QueryState<T>>({
    data: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    let active = true;

    queryFn()
      .then((data) => {
        if (!active) {
          return;
        }

        setState({ data, loading: false, error: null });
      })
      .catch((error: Error) => {
        if (!active) {
          return;
        }

        setState({ data: null, loading: false, error: error.message });
      });

    return () => {
      active = false;
    };
  }, deps);

  return state;
}

export function usePollingApiQuery<T>(queryFn: () => Promise<T>, interval = 3000, deps: ReadonlyArray<unknown> = []) {
  const [tick, setTick] = useState(0);
  const state = useApiQuery(queryFn, [tick, ...deps]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTick((value) => value + 1);
    }, interval);

    return () => {
      window.clearInterval(timer);
    };
  }, [interval]);
  return state;
}
