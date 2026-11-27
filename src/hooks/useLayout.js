import { useWindowDimensions } from 'react-native';
import { BREAKPOINTS } from '../theme/tokens';

/** phone <600 · tablet 600–1023 (72px rail) · desktop >=1024 (232 sidebar; 72 rail below 1280). */
export function useLayout() {
  const { width, height } = useWindowDimensions();
  const phone = width < BREAKPOINTS.tablet;
  const tablet = !phone && width < BREAKPOINTS.desktop;
  const desktop = width >= BREAKPOINTS.desktop;
  const wide = !phone;
  const navMode = phone ? 'bottom' : desktop && width >= BREAKPOINTS.railBelow ? 'sidebar' : 'rail';
  return { width, height, phone, tablet, desktop, wide, navMode, twoColumn: desktop };
}
