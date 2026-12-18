import { useEffect, useState } from 'react';

export function useLocalStorage<T>(
  key: string,
  initialValue: T,
  sanitize?: (raw: unknown) => T
): [T, (value: T | ((prev: T) => T)) => void] {
  const [storedValue, setStoredValue] = useState<T>(() => {
    try {
      const item = window.localStorage.getItem(key);
      if (!item) return initialValue;
      const parsed: unknown = JSON.parse(item);
      if (sanitize) return sanitize(parsed);
      if (parsed === null || parsed === undefined) return initialValue;
      if (Array.isArray(initialValue) && !Array.isArray(parsed)) return initialValue;
      if (
        typeof initialValue === 'object' &&
        !Array.isArray(initialValue) &&
        initialValue !== null &&
        (typeof parsed !== 'object' || Array.isArray(parsed))
      ) {
        return initialValue;
      }
      return parsed as T;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(storedValue));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [key, storedValue]);

  return [storedValue, setStoredValue];
}
