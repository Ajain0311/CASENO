import { useEffect, useState } from 'react';

const STORAGE_KEY = 'caseno.balance.hidden.v1';
const listeners = new Set<(hidden: boolean) => void>();

function readHidden(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

let currentHidden = readHidden();

export function setBalanceHidden(next: boolean): void {
  currentHidden = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
  }
  for (const fn of listeners) fn(next);
}

export function useBalanceVisibility(): [boolean, (next: boolean) => void] {
  const [hidden, setHidden] = useState<boolean>(currentHidden);

  useEffect(() => {
    listeners.add(setHidden);
    return () => {
      listeners.delete(setHidden);
    };
  }, []);

  return [hidden, setBalanceHidden];
}
