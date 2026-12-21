import React, { createContext, useContext } from 'react';
import type { UiStyleMode } from '../types/hisn';

const UiStyleContext = createContext<UiStyleMode>('classic');

export const UiStyleProvider: React.FC<{
  value: UiStyleMode;
  children: React.ReactNode;
}> = ({ value, children }) => (
  <UiStyleContext.Provider value={value}>{children}</UiStyleContext.Provider>
);

export function useUiStyle(): UiStyleMode {
  return useContext(UiStyleContext);
}
