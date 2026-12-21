import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ResearchTab } from '../research/ResearchTab';
import { ResearchV2 } from './ResearchV2';
import { VersionSwitch } from './VersionSwitch';
import { RESEARCH_V2_ENABLED, useResearchVersion, type ResearchVersion } from './version';

/**
 * The Research tab while two designs are compared. V1 is the original page with the switch in its
 * header and, since 12 Dec 2026, V2's Explore as its Papers sub-tab; V2 is the experiment. Each version mounts on first view and then stays
 * mounted while hidden, so switching back keeps its scroll position and state. In a release build
 * this is just V1.
 */
export function ResearchVersions() {
  const version = useResearchVersion((s) => s.version);
  const hydrated = useResearchVersion((s) => s.hydrated);
  const hydrate = useResearchVersion((s) => s.hydrate);
  const [mounted, setMounted] = useState<Record<ResearchVersion, boolean>>({ v1: false, v2: false });

  useEffect(() => {
    if (RESEARCH_V2_ENABLED) void hydrate();
  }, [hydrate]);

  // Once a version has been shown it stays mounted (hidden) so it keeps its state.
  if (hydrated && !mounted[version]) setMounted({ ...mounted, [version]: true });

  if (!RESEARCH_V2_ENABLED) return <ResearchTab />;
  // The saved choice is read from the device first, so the wrong version never flashes.
  if (!hydrated) return null;

  const switcher = <VersionSwitch />;
  return (
    <View style={styles.flex}>
      {mounted.v1 || version === 'v1' ? (
        <View style={[styles.flex, version !== 'v1' && styles.hidden]}>
          <ResearchTab leading={switcher} />
        </View>
      ) : null}
      {mounted.v2 || version === 'v2' ? (
        <View style={[styles.flex, version !== 'v2' && styles.hidden]}>
          <ResearchV2 leading={switcher} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hidden: { display: 'none' },
});
