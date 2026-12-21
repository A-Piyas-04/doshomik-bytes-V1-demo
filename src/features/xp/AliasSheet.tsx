import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMyTitles, useMyXp, useSetTitle } from '@/api/xp';
import { useLang, useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { BottomSheet } from '@/ui/BottomSheet';
import { Divider } from '@/ui/Bits';
import { RowsSkeleton } from '@/ui/Skeleton';
import { Tap } from '@/ui/Tap';
import { Emblem } from './Emblem';
import { localName } from './xp-text';

/** Pick the alias shown on the profile: the level's (follows you up) or any alias you hold. */
export function AliasSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useT();
  const lang = useLang();
  const titles = useMyTitles(visible);
  const mine = useMyXp();
  const setTitle = useSetTitle();
  if (!visible) return null;
  const data = titles.data;
  const pick = (slug: string | null) => setTitle.mutate(slug, { onSuccess: onClose });

  return (
    <BottomSheet visible onClose={onClose} title={t('xp.chooseAlias')}>
      {!data ? <RowsSkeleton rows={3} /> : null}
      {data ? (
        <View accessibilityRole="radiogroup">
          <Choice
            emblem={mine.data ? <Emblem slug={mine.data.level.title.slug} level={mine.data.level.level} size={EMBLEM} /> : <View style={styles.emblemSpace} />}
            title={t('xp.automatic')}
            subtitle={t('xp.automaticHint')}
            selected={data.automatic}
            onPress={() => pick(null)}
          />
          {data.items.map((title) => (
            <View key={title.slug}>
              <Divider inset={layout.screenPadding + EMBLEM + space.md} />
              <Choice
                emblem={<Emblem slug={title.slug} level={title.level} size={EMBLEM} />}
                title={localName(title, lang)}
                subtitle={title.level !== null ? t('xp.levelN', { n: title.level }) : t('xp.fromTeam')}
                selected={!data.automatic && data.displayed === title.slug}
                onPress={() => pick(title.slug)}
              />
            </View>
          ))}
        </View>
      ) : null}
    </BottomSheet>
  );
}

const EMBLEM = 40;

function Choice({ emblem, title, subtitle, selected, onPress }: { emblem: ReactNode; title: string; subtitle: string; selected: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Tap feedback="fill" accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={onPress} style={styles.row}>
      {emblem}
      <View style={styles.text}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="caption" tone="textSecondary">
          {subtitle}
        </AppText>
      </View>
      <View style={[styles.radio, { borderColor: selected ? colors.accent : colors.border }]}>
        {selected ? <View style={[styles.dot, { backgroundColor: colors.accent }]} /> : null}
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.md, minHeight: 56 },
  text: { flex: 1, gap: 2 },
  emblemSpace: { width: EMBLEM, height: EMBLEM },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
