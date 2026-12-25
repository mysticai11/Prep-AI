import React, { createContext, useContext } from 'react';
import { getSwissTokens, type SwissThemeMode, type SwissTokens } from './tokens';

const ThemeContext = createContext<SwissTokens>(getSwissTokens('LIGHT'));

export function ThemeProvider({
  mode,
  children,
}: {
  mode: SwissThemeMode;
  children: React.ReactNode;
}) {
  const tokens = getSwissTokens(mode);
  return <ThemeContext.Provider value={tokens}>{children}</ThemeContext.Provider>;
}

export function useTokens(): SwissTokens {
  return useContext(ThemeContext);
}
