import {type ReactNode, createContext, useContext} from 'react';

export const EmptyStateIconContext = createContext<ReactNode>(null);
export const useEmptyStateIcon = () => useContext(EmptyStateIconContext);
