'use client';

import { createContext } from 'react';

/** The bell of CallAlert, as { isOn, play }, for a page that wants to show or test it. */
export const BellContext = createContext(null);
