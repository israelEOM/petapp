import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import { View } from 'react-native';

import { AchievementModal } from '@/components/AchievementModal';
import { PipocaSceneBackground, SceneNightContext } from '@/components/PipocaScene';
import { TabBar } from '@/components/TabBar';
import { useMascotEvents } from '@/lib/useMascotEvents';
import { useSceneNight } from '@/lib/useSceneNight';
import { usePetStore } from '@/store/usePetStore';
import { useScenePreferences } from '@/store/useScenePreferences';
import { colors } from '@/theme';

export default function TabsLayout() {
  const onboarded = usePetStore((s) => s.onboarded);
  const scene = useScenePreferences((s) => s.scene);
  const autoNight = useScenePreferences((s) => s.autoNight);
  const appearance = useSceneNight(autoNight);
  useMascotEvents();
  if (!onboarded) return <Redirect href="/onboarding" />;

  return (
    <SceneNightContext.Provider value={appearance}>
      <View style={{ flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center', backgroundColor: colors.bg }}>
        <PipocaSceneBackground scene={scene} night={appearance.night} />
        <Tabs
          tabBar={(props) => <TabBar {...props} sceneNight={appearance.night} />}
          screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
        >
          <Tabs.Screen name="index" options={{ title: 'Hoje', sceneStyle: { backgroundColor: 'transparent' } }} />
          <Tabs.Screen name="health" options={{ title: 'Saúde' }} />
          <Tabs.Screen name="achievements" options={{ title: 'Conquistas' }} />
        </Tabs>
        {/* Lives here so badges earned on any tab (e.g. a health record) celebrate right away. */}
        <AchievementModal />
      </View>
    </SceneNightContext.Provider>
  );
}
