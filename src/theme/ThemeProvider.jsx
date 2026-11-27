import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { palettes } from './tokens';

const ThemeContext = createContext({ colors: palettes.dark, mode: 'system', resolved: 'dark' });
export const useTheme = () => useContext(ThemeContext);

export function ThemeProvider({ mode = 'system', children }) {
  const system = useColorScheme();
  const resolved = mode === 'system' ? (system === 'light' ? 'light' : 'dark') : mode;
  const value = useMemo(() => ({ colors: palettes[resolved], mode, resolved }), [mode, resolved]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
