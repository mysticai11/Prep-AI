import React, { createContext, useContext } from 'react';
import { useCoreStore } from '../stores/useCoreStore';
import { DARK_TOKENS, LIGHT_TOKENS, type ExamOsTokens } from './tokens';

const ThemeContext = createContext<ExamOsTokens>(LIGHT_TOKENS);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useCoreStore((s) => s.theme);
  const tokens = theme === 'DARK' ? DARK_TOKENS : LIGHT_TOKENS;
  return <ThemeContext.Provider value={tokens}>{children}</ThemeContext.Provider>;
}

export function useTokens(): ExamOsTokens {
  return useContext(ThemeContext);
}
