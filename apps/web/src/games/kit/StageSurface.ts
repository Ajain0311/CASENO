import { createContext, type RefObject } from 'react';

// Keep the ambient canvas outside the safe-area and size containment of the playfield.
export const StageSurface = createContext<RefObject<HTMLCanvasElement | null> | null>(null);
