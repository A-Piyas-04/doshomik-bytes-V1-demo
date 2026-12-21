import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useOutsideCourseDone } from '@/api/learn';
import type { CourseDetail } from '@/api/types';
import { useRuleXp } from '@/api/xp';
import { shortDate, useLang, useT } from '@/i18n';
import { hostOf, openExternal } from '@/lib/share';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { ArrowUpRight, Check } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Tap } from '@/ui/Tap';
import { AreaName } from './rows';
import { Sheet } from '@/ui/Raised';
import { ColorCap } from '@/ui/ColorCap';
import { useArea } from '@/theme/area';
import { SmoothHeight } from '@/ui/Reveal';

/**
 * A free course on another site: what it is and where it runs (the head capped in its area's
 * colour, as our course rows are), a button to open it, and "I finished this course" on a sheet for
 * when you're done (it pays XP once; undoing keeps the XP).
 */
export function OutsideCourse({ course }: { course: CourseDetail }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const xpOf = useRuleXp();
  const mark = useOutsideCourseDone(course.id);
  const [expanded, setExpanded] = useState(false);
  const site = hostOf(course.external_url!);
  const finishedAt = course.my_progress?.completed_at ?? null;
  const reward = xpOf('external_course.completed');
  const area = useArea(course.field?.slug);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.intro}>
          <ColorCap color={area.solid} />
          <AreaName slug={course.field?.slug} variant="label" />
          <AppText variant="display" accessibilityRole="header">
            {course.title}
          </AppText>
          <View style={styles.site}>
            <AppText variant="label" tone="textSecondary">
              {site}
            </AppText>
            <ArrowUpRight size={13} weight="bold" color={colors.textSecondary} />
          </View>
          {course.description ? (
            <Tap feedback="none" onPress={() => setExpanded((value) => !value)} accessibilityHint={t('common.more')}>
              <SmoothHeight>
                <AppText variant="body" tone="textSecondary" numberOfLines={expanded ? undefined : 4} style={styles.description}>
                  {course.description}
                </AppText>
              </SmoothHeight>
            </Tap>
          ) : null}
          <Button
            label={t('learn.openLink', { site })}
            trailingIcon={ArrowUpRight}
            onPress={() => void openExternal(course.external_url!)}
            accessibilityHint={t('common.opensOutside')}
            style={styles.open}
          />
        </View>

        <Sheet style={styles.finish}>
          {finishedAt ? (
            <>
              <View style={styles.finishedLine}>
                <Check size={18} weight="bold" color={colors.accent} />
                <AppText variant="bodyStrong" style={styles.flex}>
                  {t('learn.finishedOn', { date: shortDate(finishedAt, lang) })}
                </AppText>
                {reward ? (
                  <AppText variant="mono" style={{ color: colors.highlightText }}>
                    {`+${reward} XP`}
                  </AppText>
                ) : null}
              </View>
              <Button label={t('learn.notFinished')} kind="ghost" size="sm" loading={mark.isPending} onPress={() => mark.mutate(false)} style={styles.undo} />
            </>
          ) : (
            <>
              <View style={styles.finishedLine}>
                <AppText variant="bodyStrong" style={styles.flex}>
                  {t('learn.finishedQ')}
                </AppText>
                {reward ? (
                  <AppText variant="mono" style={{ color: colors.highlightText }}>
                    {`+${reward} XP`}
                  </AppText>
                ) : null}
              </View>
              <AppText variant="body" tone="textSecondary">
                {t('learn.outsideHint', { site })}
              </AppText>
              <Button label={t('learn.iFinished')} kind="secondary" block loading={mark.isPending} onPress={() => mark.mutate(true)} />
            </>
          )}
        </Sheet>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingBottom: space.x5 },
  // A solid cap of the area's colour across the head's top; the padding clears it.
  intro: { paddingHorizontal: layout.screenPadding, paddingTop: space.lg, paddingBottom: space.xxl, gap: space.sm, overflow: 'hidden' },
  site: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  description: { marginTop: space.xs },
  open: { alignSelf: 'flex-start', marginTop: space.md },
  finish: { paddingHorizontal: layout.screenPadding, paddingVertical: space.lg, gap: space.md },
  finishedLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  undo: { alignSelf: 'flex-start', marginLeft: -space.sm },
});
