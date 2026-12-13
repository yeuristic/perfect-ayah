import Head from 'expo-router/head';
import { useRef, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConclusionSection } from '@/components/landing/conclusion-section';
import { Header, type LandingSectionKey } from '@/components/landing/header';
import { HeroSection } from '@/components/landing/hero-section';
import { HowItWorksSection } from '@/components/landing/how-it-works-section';
import { LetterFamiliesSection } from '@/components/landing/letter-families-section';
import { MiniAuditSection } from '@/components/landing/mini-audit-section';
import { StorySection } from '@/components/landing/story-section';
import { VideoSection } from '@/components/landing/video-section';
import { useTheme } from '@/hooks/use-theme';

export default function LandingScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const sectionOffsets = useRef<Record<LandingSectionKey, number>>({
    video: 0,
    story: 0,
    letters: 0,
    audit: 0,
    howItWorks: 0,
  });

  const handleSectionLayout = (key: LandingSectionKey) => (event: LayoutChangeEvent) => {
    sectionOffsets.current[key] = event.nativeEvent.layout.y;
  };

  const scrollToSection = (key: LandingSectionKey) => {
    const targetY = Math.max(0, sectionOffsets.current[key] - 12);
    scrollViewRef.current?.scrollTo({ y: targetY, animated: true });
  };

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: theme.background,
          paddingTop: insets.top,
        },
      ]}>
      <Head>
        <title>Perfect Ayah — Verify the Arabic Letters in Your Daily Prayer</title>
        <meta
          name="description"
          content="An interactive Quran memorization letter verification helping non-Arabic speaking Muslims (Ajam) spot confused letters like ض/ظ, ث/س/ش/ص, and ء/ع in their daily Salah."
        />
      </Head>

      <Header onNavigate={scrollToSection} />

      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 16 }]}
        showsVerticalScrollIndicator={false}>
        <HeroSection onNavigate={scrollToSection} />

        <View onLayout={handleSectionLayout('video')}>
          <VideoSection />
        </View>

        <View onLayout={handleSectionLayout('story')}>
          <StorySection />
        </View>

        <View onLayout={handleSectionLayout('letters')}>
          <LetterFamiliesSection />
        </View>

        <View onLayout={handleSectionLayout('audit')}>
          <MiniAuditSection />
        </View>

        <View onLayout={handleSectionLayout('howItWorks')}>
          <HowItWorksSection />
        </View>

        <ConclusionSection />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
});
