import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_ENVIRONMENT, loadEnvironmentPreferences, saveEnvironmentPreferences,
  type BackgroundConfig, type StarlightConfig,
} from './environmentConfig';

export function useEnvironmentPreferences() {
  const [preferences, setPreferences] = useState(DEFAULT_ENVIRONMENT);
  const [error, setError] = useState('');
  const changed = useRef(false);

  useEffect(() => {
    let active = true;
    void loadEnvironmentPreferences().then((value) => {
      if (active && !changed.current) setPreferences(value);
    }, () => {
      if (active && !changed.current) setError('氛围设置读取失败');
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!changed.current) return;
    const timer = window.setTimeout(() => {
      void saveEnvironmentPreferences(preferences).then(
        () => setError(''),
        () => setError('氛围设置保存失败'),
      );
    }, 200);
    return () => window.clearTimeout(timer);
  }, [preferences]);

  return {
    ...preferences,
    error,
    setBackground: (background: BackgroundConfig) => {
      changed.current = true;
      setPreferences(previous => ({ ...previous, background }));
    },
    setStarlight: (starlight: StarlightConfig) => {
      changed.current = true;
      setPreferences(previous => ({ ...previous, starlight }));
    },
  };
}
