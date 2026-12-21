import { StyleSheet } from 'react-native';
import { tick } from '@/lib/haptics';
import { useColors } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Flask } from '@/ui/icons';
import { RaisedTap } from '@/ui/Raised';
import { toast } from '@/ui/Toast';
import { useRxT } from './strings';
import { useResearchVersion } from './version';

/**
 * Development only: a small raised chip at the top left of the Research tab that flips between the
 * original page (V1) and the experimental one (V2). Instant, no reload; the choice is remembered.
 */
export function VersionSwitch() {
  const t = useRxT();
  const colors = useColors();
  const version = useResearchVersion((s) => s.version);
  const setVersion = useResearchVersion((s) => s.setVersion);
  const label = version === 'v2' ? t('rx.switchV2') : t('rx.switchV1');
  const v2 = version === 'v2';

  return (
    <RaisedTap
      onPress={() => {
        tick();
        const next = v2 ? 'v1' : 'v2';
        setVersion(next);
        toast(t('rx.switchedTo', { version: next.toUpperCase() }));
      }}
      face={v2 ? colors.highlightWash : colors.surface}
      edge={v2 ? colors.highlight : colors.edge}
      style={styles.chip}
      accessibilityLabel={t('rx.switchLabel', { version: label })}
      hitSlop={6}
    >
      <Flask size={14} weight="bold" color={v2 ? colors.highlightText : colors.textSecondary} />
      <AppText variant="micro" weight="semibold" style={{ color: v2 ? colors.highlightText : colors.textSecondary }}>
        {label}
      </AppText>
    </RaisedTap>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 28, paddingHorizontal: space.sm, borderRadius: radius.sm },
});
