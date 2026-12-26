import React, { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';
import { getSwissTokens, type SwissThemeMode, type SwissTokens } from './tokens';

const ThemeContext = createContext<SwissTokens>(getSwissTokens('LIGHT'));

export function ThemeProvider({
  mode,
  children,
}: {
  mode: SwissThemeMode;
  children: React.ReactNode;
}) {
  const systemScheme = useColorScheme();
  const tokens = getSwissTokens(mode, systemScheme);
  return <ThemeContext.Provider value={tokens}>{children}</ThemeContext.Provider>;
}

export function useTokens(): SwissTokens {
  return useContext(ThemeContext);
}
