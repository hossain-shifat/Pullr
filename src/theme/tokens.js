// Source: "10 · Spec + DaisyUI theme" and "11 · Theme Graphite Emerald" from the supplied design ZIP.
export const palettes = {
  dark: {
    name: 'dark',
    base100: '#1E2B23', base200: '#1E2B23', base300: '#26372B', line: '#2D3F32',
    text: '#E8F0E6', muted: '#A9BDAB',
    primary: '#A8D878', primaryContent: '#13200F', selectedBg: '#2C4535',
    audio: '#D9A6D4', audioBg: '#33273A', chapters: '#E3B46A', chaptersBg: '#3A3222',
    success: '#A8D878', warning: '#E3B46A', error: '#F0A08C',
    overlay: 'rgba(8,14,10,0.68)',
    thumbA: '#2C4535', thumbB: '#243529', thumbC: '#19251D', sun: '#E3B46A',
    well: '#19251D',
    raised: '4px 4px 9px #131C16, -3px -3px 8px #2A3B30',
    inset: 'inset 3px 3px 6px #101813, inset -3px -3px 6px #26372B',
  },
  light: {
    name: 'light',
    base100: '#DCE7D9', base200: '#DCE7D9', base300: '#CFDDCB', line: '#BFD0BB', well: '#D0DECC',
    text: '#10231A', muted: '#47604F',
    primary: '#1B5E3A', primaryContent: '#F2FAF0', selectedBg: '#C3DBC2',
    audio: '#7E235E', audioBg: '#E6D3DF', chapters: '#7A4E00', chaptersBg: '#E8DDBB',
    success: '#1B5E3A', warning: '#7A4E00', error: '#A8321F',
    overlay: 'rgba(16,35,26,0.45)',
    thumbA: '#1B3A2A', thumbB: '#0A2D1E', thumbC: '#18191A', sun: '#FCAE7C',
    raised: '5px 5px 10px #B3C4AF, -5px -5px 10px #F3FAF0',
    inset: 'inset 3px 3px 7px #B3C4AF, inset -3px -3px 7px #F3FAF0',
  },
};

// Sizes from the spec sheet ("Cards and sheet sizing").
export const sizes = {
  radiusChip: 8, radiusCard: 18, radiusButton: 12, radiusSheet: 24, radiusPanel: 12,
  downloadCardH: 96, cardMargin: 4, cardPad: 8, preview: 80, menuW: 44, cardGap: 12,
  sectionH: 44, optionH: 56, badgeW: 40, radio: 20, optionGap: 10, optionRowGap: 8,
  sheetH: 640, sheetHeader: 56, sheetFooterBtn: 48,
  navH: 64, navIcon: 24, navLabel: 11,
  rail: 72, sidebar: 232, header: 64, sourceCol: 380, panelGap: 24,
  chipH: 24, tap: 44,
};

export const type = {
  page: 22, sheet: 18, section: 16, option: 15, body: 14, meta: 12, label: 11,
  family: { display: 'PlusJakartaSans_800ExtraBold', displayMedium: 'PlusJakartaSans_700Bold', regular: 'PlusJakartaSans_500Medium', medium: 'PlusJakartaSans_600SemiBold', semibold: 'PlusJakartaSans_700Bold', bold: 'PlusJakartaSans_800ExtraBold' },
};

export const BREAKPOINTS = { tablet: 600, desktop: 1024, railBelow: 1280 };
