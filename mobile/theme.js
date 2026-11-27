import { createContext, useContext } from 'react';

// Colors taken from the reference design: pure black base, purple / orange / red accents.
export const palettes = {
  dark: {
    mode: 'dark',
    bg: '#000000',
    card: '#1C1A1B',
    card2: '#262425',
    input: '#141213',
    border: '#2B2829',
    text: '#FFFFFF',
    muted: '#9B979A',
    purple: '#6C47FF',
    orange: '#FF6B2C',
    red: '#E5173F',
    green: '#4ADE80',
    amber: '#F6CF7A',
    teal: '#4FD1C5',
  },
  light: {
    mode: 'light',
    bg: '#F4F3F8',
    card: '#FFFFFF',
    card2: '#ECEAF3',
    input: '#FFFFFF',
    border: '#E2DFEA',
    text: '#14121A',
    muted: '#6F6B78',
    purple: '#5B35F2',
    orange: '#F2571A',
    red: '#D4123A',
    green: '#1F9D55',
    amber: '#B7791F',
    teal: '#0E9F94',
  },
};

export const ThemeContext = createContext(palettes.dark);
export const useC = () => useContext(ThemeContext);

export const PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];
export const STATUSES = ['To do', 'Doing', 'Done'];

export const PRIORITY_COLOR = {
  Critical: '#E5173F',
  High: '#FF6B2C',
  Medium: '#E0A100',
  Low: '#22A861',
};

export const STATUS_COLOR = {
  'To do': '#8E8A90',
  Doing: '#6C47FF',
  Done: '#22A861',
};

// Lower number = more urgent. Case-insensitive; unknown values go last.
const PRIORITY_RANK = { critical: 0, high: 1, medium: 2, low: 3 };
export const priorityRank = (p) =>
  PRIORITY_RANK[String(p || '').trim().toLowerCase()] ?? 4;

// 8-digit hex = color with transparency, works in both themes
export const tint = (hex, alpha = '26') => hex + alpha;

export function parseContent(item) {
  try {
    return JSON.parse(item.content) || {};
  } catch {
    return {};
  }
}
