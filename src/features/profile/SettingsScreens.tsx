import { useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Switch, View, useWindowDimensions } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useBlock, useBlocks, useMe, useSavedPosts, useUpdateMe } from '@/api/social';
import type { Post } from '@/api/types';
import { useT } from '@/i18n';
import { usePrefs, type DevUser, type Lang, type ThemePreference } from '@/lib/prefs';
import { loadRdFonts } from '@/theme/fonts';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Avatar } from '@/ui/Avatar';
import { Divider, ListFooter, NAV_TEXT_INSET, NavRow, SectionLabel } from '@/ui/Bits';
import { Button } from '@/ui/Button';
import { ChipRow } from '@/ui/Chips';
import { BookmarkSimple, Lock, MapTrifold, Prohibit } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Segmented } from '@/ui/Segmented';
import { GridSkeleton, RowsSkeleton } from '@/ui/Skeleton';
import { EmptyState } from '@/ui/States';
import { go } from '@/shell/nav';
import { PostTile } from '../explore/PostTile';
import { InterestsSheet } from '../fields';
import { EDGE, Sheet } from '@/ui/Raised';

/** Settings: language and theme, your fields, saved posts, privacy and blocked accounts. */
export function SettingsScreen() {
  const t = useT();
  const colors = useColors();
  const queryClient = useQueryClient();
  const lang = usePrefs((s) => s.lang);
  const theme = usePrefs((s) => s.theme);
  const devUser = usePrefs((s) => s.devUser);
  const setPrefs = usePrefs((s) => s.set);
  const me = useMe();
  const update = useUpdateMe();
  const [interests, setInterests] = useState(false);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title={t('set.title')} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <SectionLabel label={t('set.app')} />
        <Sheet>
          <View style={styles.choice}>
            <AppText variant="bodyStrong">{t('set.language')}</AppText>
            <Segmented<Lang>
              label={t('set.language')}
              options={[
                { value: 'en', label: 'English' },
                { value: 'bn', label: 'বাংলা' },
              ]}
              value={lang}
              onChange={(value) => setPrefs({ lang: value })}
            />
          </View>
          <Divider />
          <View style={styles.choice}>
            <AppText variant="bodyStrong">{t('set.theme')}</AppText>
            <Segmented<ThemePreference>
              label={t('set.theme')}
              options={[
                { value: 'light', label: t('set.themeLight') },
                { value: 'dark', label: t('set.themeDark') },
                { value: 'rd', label: t('set.themeRd'), a11yLabel: t('set.themeRdA11y') },
                { value: 'system', label: t('set.themeSystem') },
              ]}
              value={theme}
              // RD's heading face loads first, so the switch lands in one step with no font swap.
              onChange={(value) => (value === 'rd' ? void loadRdFonts().then(() => setPrefs({ theme: value })) : setPrefs({ theme: value }))}
            />
          </View>
        </Sheet>

        <SectionLabel label={t('set.account')} />
        <Sheet>
          <NavRow icon={MapTrifold} title={t('set.interests')} subtitle={t('int.hint')} onPress={() => setInterests(true)} />
          <Divider inset={NAV_TEXT_INSET} />
          <NavRow icon={BookmarkSimple} title={t('set.savedPosts')} onPress={go.savedPosts} />
          <Divider inset={NAV_TEXT_INSET} />
          <View style={styles.toggleRow}>
            <View style={styles.icon}>
              <Lock size={22} color={colors.textSecondary} />
            </View>
            <View style={styles.flex}>
              <AppText variant="bodyStrong">{t('set.private')}</AppText>
              <AppText variant="caption" tone="textSecondary">
                {t('set.privateHint')}
              </AppText>
            </View>
            <Switch
              value={me.data?.is_private ?? false}
              onValueChange={(value) => update.mutate({ is_private: value })}
              trackColor={{ true: colors.accent, false: colors.border }}
              thumbColor={colors.surface}
              accessibilityLabel={t('set.private')}
            />
          </View>
          <Divider inset={NAV_TEXT_INSET} />
          <NavRow icon={Prohibit} title={t('set.blocked')} onPress={go.blocked} />
        </Sheet>

        {__DEV__ ? (
          <>
            <SectionLabel label={t('set.devUser')} />
            <Sheet style={styles.choice}>
              <ChipRow<DevUser>
                wrap
                options={(['admin', 'learner1', 'learner2'] as const).map((value) => ({ value, label: value }))}
                value={devUser ?? 'admin'}
                onChange={(value) => {
                  setPrefs({ devUser: value });
                  // Everything cached belongs to the previous account.
                  queryClient.clear();
                }}
              />
            </Sheet>
          </>
        ) : null}

        <SectionLabel label={t('set.about')} />
        <AppText variant="caption" tone="textTertiary" style={styles.pad}>
          {`Doshomik Bytes · ${t('set.version', { v: Constants.expoConfig?.version ?? '0' })}`}
        </AppText>
      </ScrollView>
      <InterestsSheet visible={interests} onClose={() => setInterests(false)} />
    </View>
  );
}

export function SavedPostsScreen() {
  const t = useT();
  const colors = useColors();
  const { width } = useWindowDimensions();
  const saved = useSavedPosts();
  const size = Math.min(width, 720) / 3 - 2;
  const renderItem = useCallback(
    ({ item }: { item: Post }) => (
      <View style={styles.cell}>
        <PostTile post={item} size={size} />
      </View>
    ),
    [size],
  );
  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title={t('set.savedPosts')} />
      <FlashList
        data={saved.items}
        numColumns={3}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        ItemSeparatorComponent={Gap}
        ListEmptyComponent={
          saved.isPending ? <GridSkeleton rows={2} /> : <EmptyState icon={BookmarkSimple} title={t('set.savedEmptyTitle')} message={t('set.savedEmpty')} />
        }
        onEndReached={saved.loadMore}
        ListFooterComponent={<ListFooter loading={saved.isFetchingNextPage} />}
      />
    </View>
  );
}

function Gap() {
  return <View style={{ height: 2 }} />;
}

/** The accounts you blocked, as rows on one white sheet, each with Unblock. */
export function BlockedScreen() {
  const t = useT();
  const colors = useColors();
  const blocks = useBlocks();
  const unblock = useBlock();
  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title={t('set.blocked')} />
      <FlashList
        data={blocks.items}
        keyExtractor={(item) => item.user.id}
        renderItem={({ item, index }) => (
          <View
            style={[
              styles.blockRow,
              { backgroundColor: colors.surface, borderBottomColor: colors.divider },
              index === 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border } : null,
              index === blocks.items.length - 1 ? { borderBottomWidth: EDGE.bottom, borderBottomColor: colors.edge } : null,
            ]}
          >
            <Avatar url={item.user.avatar_url} name={item.user.display_name ?? item.user.username} size={40} />
            <AppText variant="bodyStrong" style={styles.flex}>
              {item.user.username}
            </AppText>
            <Button label={t('common.unblock')} kind="secondary" size="sm" onPress={() => unblock.mutate({ userId: item.user.id, block: false })} />
          </View>
        )}
        ListEmptyComponent={blocks.isPending ? <RowsSkeleton rows={2} avatar /> : <EmptyState icon={Prohibit} message={t('set.blockedEmpty')} />}
        contentContainerStyle={styles.list}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingBottom: space.x5 },
  choice: { paddingHorizontal: layout.screenPadding, paddingVertical: space.md, gap: space.md },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.md },
  icon: { width: 24, alignItems: 'center' },
  pad: { paddingHorizontal: layout.screenPadding },
  cell: { paddingHorizontal: 1 },
  // The page shows between the header's rule and the sheet's own hairline.
  list: { paddingTop: space.md },
  blockRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
});
