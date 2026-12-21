import { useMutation, useQuery } from '@tanstack/react-query';
import { create } from 'zustand';
import { translate } from '@/i18n';
import { success } from '@/lib/haptics';
import { toast } from '@/ui/Toast';
import { api } from './client';
import { useCursorList } from './paging';
import { keys, queryClient } from './query';
import type { Account, Level, MyTitles, MyXp, TitleRef, XpEvent, XpGain, XpRule } from './types';

// XP, levels and aliases (backend migration 008). XP is paid by Learn and Practice actions; their
// responses carry `xp`, which goes through onXpGain.

export const useMyXp = () =>
  useQuery({ queryKey: keys.myXp, queryFn: ({ signal }) => api.get<MyXp>('/me/xp', undefined, signal) });

/** The XP ledger, newest first. Each page size keeps its own cache (Progress shows 5, history 30). */
export const useXpEvents = (limit = 30) => useCursorList<XpEvent>([...keys.xpEvents, limit], '/me/xp/events', {}, { limit });

const levelsQuery = {
  queryKey: keys.levels,
  queryFn: ({ signal }: { signal?: AbortSignal }) => api.get<{ items: Level[] }>('/levels', undefined, signal).then((r) => r.items),
  staleTime: 30 * 60_000,
  meta: { persist: true },
};

/** The ladder. `enabled` false still reads (and follows) the cache, without fetching. */
export const useLevels = (enabled = true) => useQuery({ ...levelsQuery, enabled });

export const useXpRules = () =>
  useQuery({
    queryKey: keys.xpRules,
    queryFn: ({ signal }) => api.get<{ items: XpRule[] }>('/xp/rules', undefined, signal).then((r) => r.items),
    staleTime: 30 * 60_000,
    meta: { persist: true },
  });

export const useMyTitles = (enabled = true) =>
  useQuery({ queryKey: keys.myTitles, queryFn: ({ signal }) => api.get<MyTitles>('/me/titles', undefined, signal), enabled });

/** Shows one of the user's aliases; null goes back to their level's. */
export function useSetTitle() {
  return useMutation({
    mutationFn: (slug: string | null) => api.put('/me/title', { title: slug }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: keys.me });
      void queryClient.invalidateQueries({ queryKey: keys.myTitles });
      void queryClient.invalidateQueries({ queryKey: ['user'] });
      toast(translate('xp.aliasSaved'));
    },
    onError: () => toast(translate('common.actionFailed'), { tone: 'error' }),
  });
}

/** What XP a rule pays, by code (0 when the rule is paused or unknown). */
export function useRuleXp(): (code: string) => number {
  const rules = useXpRules();
  return (code) => rules.data?.find((rule) => rule.code === code)?.xp ?? 0;
}

// ---------- Reacting to XP in a response ----------

interface LevelUpState {
  pending: { level: number; title: TitleRef } | null;
  /** While a practice session runs, the celebration waits for its results (see holdLevelUps). */
  held: boolean;
}

/** The level-up to celebrate (LevelUpCelebration reads it); set by onXpGain. */
export const useLevelUp = create<LevelUpState>(() => ({ pending: null, held: false }));

export const dismissLevelUp = () => useLevelUp.setState({ pending: null });

let holds = 0;

/**
 * Hold the level-up celebration while someone is mid-session, so a dialog never lands between a
 * question and its feedback: a level reached meanwhile shows as the small achievement notice, and
 * the celebration opens once every hold is released (results, or leaving the session). Holds are
 * counted, so a session replacing another (Review mistakes from results) keeps its own. Returns
 * the release, which is safe to call more than once.
 */
export function holdLevelUps(): () => void {
  holds += 1;
  useLevelUp.setState({ held: true });
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holds = Math.max(0, holds - 1);
    if (holds > 0) return;
    // A level-up waiting: the celebration replaces the notice that stood in for it.
    if (useLevelUp.getState().pending && useAchievement.getState().current?.reachedLevel) dismissAchievement();
    useLevelUp.setState({ held: false });
  };
}

/** What paid the XP, named on the achievement toast. */
export type XpReason = 'lesson' | 'halfway' | 'course';

/**
 * An XP award to show (AchievementToast reads it): the amount, what paid it, the emblem of the
 * level it counts toward, and, when the thresholds are cached, the bar from where you were to
 * where you are with the XP still to go.
 */
export interface Achievement {
  id: number;
  awarded: number;
  reason: XpReason | null;
  /** A level reached while the celebration is held: the notice names it. */
  reachedLevel?: number;
  level: number;
  levelSlug: string | null;
  band: { from: number; to: number; left: number; nextLevel: number } | null;
}

export const useAchievement = create<{ current: Achievement | null }>(() => ({ current: null }));
export const dismissAchievement = () => useAchievement.setState({ current: null });
let achievementId = 0;

/**
 * The one reaction to XP: refresh what shows totals, then either open the level-up celebration or
 * show the achievement toast ("+10 XP", the bar filling, "40 XP to level 4"). Nothing happens when
 * the action paid nothing (already paid, or capped).
 */
export function onXpGain(gain: XpGain | undefined, reason?: XpReason): void {
  if (!gain) return;
  queryClient.setQueryData<Account>(keys.me, (me) => (me?.xp ? { ...me, xp: { ...me.xp, total: gain.total, level: gain.level } } : me));
  if (gain.awarded === 0) return;
  // Read the thresholds before the refresh replaces the cached level.
  const achievement = achievementFor(gain, reason ?? null);
  void queryClient.invalidateQueries({ queryKey: keys.myXp });
  void queryClient.invalidateQueries({ queryKey: keys.me, exact: true });
  if (gain.level_up) {
    success();
    void queryClient.invalidateQueries({ queryKey: keys.myTitles });
    void queryClient.invalidateQueries({ queryKey: ['user'] }); // profile headers show the level
    useLevelUp.setState({ pending: gain.level_up });
    if (useLevelUp.getState().held) useAchievement.setState({ current: { ...achievement, reachedLevel: gain.level_up.level } });
    return;
  }
  if (achievement.band || queryClient.getQueryData(keys.levels)) {
    useAchievement.setState({ current: achievement });
    return;
  }
  // Nothing on this device knows the thresholds yet (a lesson opened straight from a link): fetch
  // the ladder once (it is kept between launches), so the toast arrives with its bar instead of
  // growing one a moment later.
  const show = () => useAchievement.setState({ current: { ...achievementFor(gain, reason ?? null), id: achievement.id } });
  queryClient.ensureQueryData(levelsQuery).then(show, show);
}

function achievementFor(gain: XpGain, reason: XpReason | null): Achievement {
  const mine = queryClient.getQueryData<MyXp>(keys.myXp);
  const levels = queryClient.getQueryData<Level[]>(keys.levels);
  const here = mine?.level.level === gain.level ? mine.level : levels?.find((l) => l.level === gain.level);
  const next = nextLevelAfter(gain.level);
  let band: Achievement['band'] = null;
  if (here && next && next.min_xp > here.min_xp && next.min_xp > gain.total) {
    const span = next.min_xp - here.min_xp;
    band = {
      from: Math.max(0, gain.total - gain.awarded - here.min_xp) / span,
      to: (gain.total - here.min_xp) / span,
      left: next.min_xp - gain.total,
      nextLevel: next.level,
    };
  }
  achievementId += 1;
  return { id: achievementId, awarded: gain.awarded, reason, level: gain.level, levelSlug: here?.title.slug ?? null, band };
}

/** Thresholds never change, so a cached Progress or ladder from before this award still holds. */
function nextLevelAfter(level: number): { level: number; min_xp: number } | undefined {
  const fromMine = queryClient.getQueryData<MyXp>(keys.myXp)?.next_level;
  if (fromMine?.level === level + 1) return fromMine;
  return queryClient.getQueryData<Level[]>(keys.levels)?.find((l) => l.level === level + 1);
}
