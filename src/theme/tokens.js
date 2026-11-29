// Source: "10 · Spec + DaisyUI theme" and "11 · Theme Graphite Emerald" from the supplied design ZIP.
export const palettes = {
  dark: {
    name: 'dark',
    base100: '#070A08', base200: '#0F1310', base300: '#1A1E1C', line: '#2C322F',
    text: '#DBDFDC', muted: '#929B96',
    primary: '#00C37A', primaryContent: '#001207', selectedBg: '#052616',
    audio: '#D476CD', audioBg: '#2A1530', chapters: '#F59145', chaptersBg: '#33261A',
    success: '#75D78D', warning: '#F59145', error: '#F4514F',
    overlay: 'rgba(0,0,0,0.6)',
    thumbA: '#1B3A2A', thumbB: '#0A2D1E', thumbC: '#18191A', sun: '#FCAE7C',
  },
  light: {
    name: 'light',
    base100: '#E3DAC6', base200: '#D7CDB8', base300: '#C8BCA5', line: '#B2A289',
    text: '#25170C', muted: '#544533',
    primary: '#006543', primaryContent: '#ECE4CF', selectedBg: '#A3C9AA',
    audio: '#7E235E', audioBg: '#D9B5CC', chapters: '#6F4B00', chaptersBg: '#D9C79F',
    success: '#005810', warning: '#903B00', error: '#A50B25',
    overlay: 'rgba(37,23,12,0.45)',
    thumbA: '#1B3A2A', thumbB: '#0A2D1E', thumbC: '#18191A', sun: '#FCAE7C',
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
  family: { display: 'SpaceGrotesk_700Bold', displayMedium: 'SpaceGrotesk_600SemiBold', regular: 'Inter_400Regular', medium: 'Inter_500Medium', semibold: 'Inter_600SemiBold', bold: 'Inter_700Bold' },
};

export const BREAKPOINTS = { tablet: 600, desktop: 1024, railBelow: 1280 };
