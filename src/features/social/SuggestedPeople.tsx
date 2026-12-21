import { ScrollView, StyleSheet, View } from 'react-native';
import { useFollow, useSuggestions } from '@/api/social';
import { useT } from '@/i18n';
import { go } from '@/shell/nav';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Avatar } from '@/ui/Avatar';
import { SectionLabel } from '@/ui/Bits';
import { Button } from '@/ui/Button';
import { Raised } from '@/ui/Raised';
import { Tap } from '@/ui/Tap';

/**
 * "Suggested for you": a short horizontal row of people to follow, on the page between the area
 * rail and the first post. The heading sits on the page and each person is a raised card, like
 * every other set of objects in the app. Hidden when there are none.
 */
export function SuggestedPeople() {
  const t = useT();
  const suggestions = useSuggestions();
  const follow = useFollow();
  if (!suggestions.data?.length) return null;
  return (
    <View style={styles.wrap}>
      <SectionLabel label={t('feed.suggested')} style={styles.label} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {suggestions.data.map((person) => {
          const name = person.display_name ?? person.username;
          return (
            <Raised key={person.id} style={styles.person}>
              <Tap onPress={() => go.user(person.id)} style={styles.who} accessibilityLabel={t('a11y.openProfile', { name })}>
                <Avatar url={person.avatar_url} name={name} size={64} />
                <AppText variant="label" weight="semibold" numberOfLines={1} align="center">
                  {name}
                </AppText>
                <AppText variant="caption" tone="textTertiary" numberOfLines={1} align="center">
                  @{person.username}
                </AppText>
              </Tap>
              <Button
                label={t('profile.follow')}
                size="sm"
                block
                onPress={() => follow.mutate({ user: person, follow: true, isPrivate: person.is_private })}
              />
            </Raised>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingBottom: space.md },
  label: { paddingTop: space.md },
  row: { paddingHorizontal: layout.screenPadding, gap: space.md },
  person: { width: 148, padding: space.md, gap: space.md },
  who: { alignItems: 'center', gap: space.xs },
});
