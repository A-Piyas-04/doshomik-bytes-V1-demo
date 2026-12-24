import { StyleSheet } from 'react-native';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { CaretRight, Lightbulb } from '@/ui/icons';
import { Tap } from '@/ui/Tap';

/**
 * The way to the ideas a paper builds on, in its header under the title: an icon and words, marked
 * optional, so it reads as help and not as a step you must take first. Sits on a coloured face, so
 * it takes the face's soft ink.
 */
export function KeyConceptsLink({ onPress, soft }: { onPress: () => void; soft: string }) {
  const t = useT();
  const colors = useColors();
  return (
    <Tap onPress={onPress} hitSlop={{ top: 8, bottom: 8 }} accessibilityLabel={`${t('paper.keyConcepts')}, ${t('paper.optional')}`} style={styles.link}>
      <Lightbulb size={16} weight="bold" color={colors.text} />
      <AppText variant="label" weight="semibold">
        {t('paper.keyConcepts')}
      </AppText>
      <AppText variant="caption" style={{ color: soft }}>
        {t('paper.optional')}
      </AppText>
      <CaretRight size={12} weight="bold" color={soft} />
    </Tap>
  );
}

const styles = StyleSheet.create({
  link: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: space.xs + 2, minHeight: 28 },
});
