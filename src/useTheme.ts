import { useEffect, useState } from 'react';

type Theme = 'light' | 'dark';
const KEY = 'lego-pictures-web:theme';
const darkQuery = matchMedia('(prefers-color-scheme: dark)');

/** Follows the device until the person picks otherwise; picking the device's theme follows it again. */
export function useTheme(): [Theme, () => void] {
  const [device, setDevice] = useState<Theme>(darkQuery.matches ? 'dark' : 'light');
  const [choice, setChoice] = useState(() => document.documentElement.dataset.theme as Theme | undefined);

  useEffect(() => {
    const update = () => setDevice(darkQuery.matches ? 'dark' : 'light');
    darkQuery.addEventListener('change', update);
    return () => darkQuery.removeEventListener('change', update);
  }, []);

  const theme = choice ?? device;
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    const override = next === device ? undefined : next;
    setChoice(override);
    if (override) document.documentElement.dataset.theme = override;
    else delete document.documentElement.dataset.theme;
    try {
      if (override) localStorage.setItem(KEY, override);
      else localStorage.removeItem(KEY);
    } catch {
      // Storage is blocked; the choice lasts until the page closes.
    }
  };
  return [theme, toggle];
}
