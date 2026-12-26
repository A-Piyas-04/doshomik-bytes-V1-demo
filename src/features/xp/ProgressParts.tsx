import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { MyXp, XpEvent, XpRule } from '@/api/types';
import { relativeTime, useLang, useT, type MessageKey } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Divider } from '@/ui/Bits';
import { Button } from '@/ui/Button';
import { CaretRight, Exam, GraduationCap, Notebook, Sparkle, Target, type IconComponent } from '@/ui/icons';
import { Raised, RaisedTap } from '@/ui/Raised';
import { Tap } from '@/ui/Tap';
import { Emblem } from './Emblem';
import { localName } from './xp-text';

/** The icon column of an XP row, and the amount column on its right. */
const ICON_COL = 28;
export const AMOUNT_COL = 52;

/**
 * A section's head on Progress: the name in bold, an optional count or action on the right. Tighter
 * than Learn's head (16 dp above, 8 under), so the sections stack in one compact scroll.
 */
export function SectionHead({ label, meta, action, onAction }: { label: string; meta?: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.head}>
      <AppText variant="title" accessibilityRole="header" style={styles.flex}>
        {label}
      </AppText>
      {meta ? (
        <AppText variant="mono" tone="textSecondary">
          {meta}
        </AppText>
      ) : null}
      {action && onAction ? (
        <Tap onPress={onAction} hitSlop={12}>
          <AppText variant="label" weight="semibold" tone="accent">
            {action}
          </AppText>
        </Tap>
      ) : null}
    </View>
  );
}

/**
 * The alias on the profile, kept apart from the level you have earned: the alias and its emblem, and
 * under it either "Follows your level" or the level that is really yours. One tap opens the sheet.
 */
export function ProfileAliasCard({ data, onPress }: { data: MyXp; onPress: () => void }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const alias = localName(data.title, lang);
  const detail = data.title_is_automatic ? t('xp.aliasFollows') : t('xp.yourLevelIs', { n: data.level.level, alias: localName(data.level.title, lang) });
  return (
    <RaisedTap onPress={onPress} accessibilityLabel={`${t('xp.shownAs')}: ${alias}. ${detail}`} accessibilityHint={t('xp.change')} style={styles.alias}>
      <Emblem slug={data.title.slug} size={52} depth cast={colors.edge} />
      <View style={styles.flex}>
        <AppText variant="meta" tone="textSecondary">
          {t('xp.shownAs')}
        </AppText>
        <AppText variant="lead" style={{ color: colors.highlightText }}>
          {alias}
        </AppText>
        <AppText variant="caption" tone="textSecondary">
          {detail}
        </AppText>
      </View>
      <View style={styles.change}>
        <AppText variant="label" weight="semibold" tone="accent">
          {t('xp.change')}
        </AppText>
        <CaretRight size={14} weight="bold" color={colors.accent} />
      </View>
    </RaisedTap>
  );
}

type Category = 'learning' | 'practice' | 'quizzes';

const CATEGORIES: { key: Category; label: MessageKey; icon: IconComponent }[] = [
  { key: 'learning', label: 'xp.cat.learning', icon: GraduationCap },
  { key: 'practice', label: 'xp.cat.practice', icon: Target },
  { key: 'quizzes', label: 'xp.cat.quizzes', icon: Exam },
];

/** Which group a rule belongs to, from its code; a rule added later falls into the nearest one. */
function categoryOf(code: string): Category {
  if (/quiz|exam/.test(code)) return 'quizzes';
  if (/practice|question|answer/.test(code)) return 'practice';
  return 'learning';
}

/**
 * Every XP rule, all shown, in three groups: learning, practice, quizzes and exams. Each group is a
 * raised panel with its glyph and name (teal for learning, Practice's yellow for practice and exams),
 * then its rules with the XP lined up on the right and any daily limit under the rule.
 */
export function EarnRules({ rules }: { rules: XpRule[] }) {
  const t = useT();
  const colors = useColors();
  const groups = CATEGORIES.map((category) => ({ ...category, rules: rules.filter((rule) => categoryOf(rule.code) === category.key) })).filter(
    (group) => group.rules.length > 0,
  );
  return (
    <View style={styles.stack}>
      {groups.map(({ key, label, icon: Icon, rules: list }) => (
        <Raised key={key} style={styles.panel}>
          <View style={[styles.panelHead, { borderBottomColor: colors.divider }]} accessibilityRole="header">
            <Icon size={20} weight="duotone" color={key === 'learning' ? colors.accent : colors.practiceText} />
            <AppText variant="bodyStrong" style={styles.flex}>
              {t(label)}
            </AppText>
            <AppText variant="meta" tone="textTertiary">
              XP
            </AppText>
          </View>
          {list.map((rule, index) => (
            <View key={rule.code}>
              {index > 0 ? <Divider inset={space.md} /> : null}
              <RuleRow rule={rule} />
            </View>
          ))}
        </Raised>
      ))}
    </View>
  );
}

function RuleRow({ rule }: { rule: XpRule }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  return (
    <View style={styles.ruleRow}>
      <View style={styles.flex}>
        <AppText variant="body">{localName(rule, lang)}</AppText>
        {rule.daily_cap ? (
          <AppText variant="caption" tone="textSecondary">
            {t('xp.capPerDay', { n: rule.daily_cap })}
          </AppText>
        ) : null}
      </View>
      <AppText variant="mono" weight="bold" align="right" style={[styles.amount, { color: colors.highlightText }]}>
        {`+${rule.xp}`}
      </AppText>
    </View>
  );
}

const TARGET_ICON: Record<NonNullable<XpEvent['target']>['type'], IconComponent> = {
  learn_item: Notebook,
  course: GraduationCap,
  question: Target,
  quiz: Exam,
};

/**
 * One award: what you did (the lesson, course, question or quiz) first, why it paid under it, the
 * amount in gold on the right. `when` adds the relative time (the Progress preview); the history's
 * day groups already say when. A deduction by the team shows in the danger colour.
 */
export function XpEventRow({ event, when }: { event: XpEvent; when?: boolean }) {
  const lang = useLang();
  const colors = useColors();
  const gain = event.amount > 0;
  const reason = localName(event, lang);
  const primary = event.target?.title ?? event.note ?? reason;
  const secondary = primary === reason ? null : reason;
  const Icon = event.target ? TARGET_ICON[event.target.type] : Sparkle;
  const meta = [secondary, when ? relativeTime(event.created_at, lang) : null].filter(Boolean).join(' · ');
  return (
    <View style={styles.eventRow}>
      <View style={styles.icon}>
        <Icon size={18} weight="duotone" color={colors.textSecondary} />
      </View>
      <View style={styles.flex}>
        <AppText variant="body" weight="medium" numberOfLines={2}>
          {primary}
        </AppText>
        {meta ? (
          <AppText variant="caption" tone="textSecondary" numberOfLines={1}>
            {meta}
          </AppText>
        ) : null}
      </View>
      <AppText variant="mono" weight="bold" align="right" style={[styles.amount, { color: gain ? colors.highlightText : colors.danger }]}>
        {gain ? `+${event.amount}` : String(event.amount)}
      </AppText>
    </View>
  );
}

/** Rows in one raised panel, hairlines between them. */
export function EventPanel({ children }: { children: ReactNode[] }) {
  return (
    <Raised style={styles.panel}>
      {children.map((child, index) => (
        <View key={index}>
          {index > 0 ? <Divider inset={space.md + ICON_COL} /> : null}
          {child}
        </View>
      ))}
    </Raised>
  );
}

/** No XP yet: say how the first comes, and offer the two ways to get it. */
export function FirstXp() {
  const t = useT();
  return (
    <Raised style={[styles.panel, styles.first]}>
      <AppText variant="bodyStrong">{t('xp.emptyTitle')}</AppText>
      <AppText variant="body" tone="textSecondary">
        {t('xp.historyEmpty')}
      </AppText>
      <View style={styles.firstActions}>
        <Button label={t('xp.startLearning')} onPress={go.learn} style={styles.flex} />
        <Button label={t('xp.startPractice')} kind="practice" onPress={go.practice} style={styles.flex} />
      </View>
    </Raised>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm, paddingHorizontal: layout.screenPadding, paddingTop: space.xl, paddingBottom: space.sm + 2 },
  stack: { paddingHorizontal: layout.screenPadding, gap: space.md },
  panel: { marginHorizontal: 0, overflow: 'hidden' },
  alias: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginHorizontal: layout.screenPadding, paddingHorizontal: space.md, paddingVertical: space.md },
  change: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  panelHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.sm + 2, borderBottomWidth: StyleSheet.hairlineWidth },
  ruleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, paddingVertical: space.sm + 2 },
  amount: { width: AMOUNT_COL },
  eventRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.md, paddingVertical: space.sm + 2, gap: space.xs },
  icon: { width: ICON_COL },
  first: { padding: space.lg, gap: space.xs },
  firstActions: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
});
