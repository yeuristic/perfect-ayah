import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { openBrowserAsync, WebBrowserPresentationStyle } from 'expo-web-browser';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Fonts, Radii } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type YouTubeEmbedProps = {
  videoId: string;
  title: string;
};

/**
 * Renders a thumbnail card on native iOS/Android that opens the YouTube video in an in-app browser.
 */
export function YouTubeEmbed({ videoId, title }: YouTubeEmbedProps) {
  const theme = useTheme();

  const handlePress = () => {
    void openBrowserAsync(`https://youtu.be/${videoId}`, {
      presentationStyle: WebBrowserPresentationStyle.AUTOMATIC,
    });
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Play ${title} on YouTube`}
      onPress={handlePress}
      style={({ pressed }) => [styles.container, pressed && styles.pressed]}>
      <Image
        source={{ uri: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` }}
        contentFit="cover"
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.scrim} />
      <View style={styles.overlayContent}>
        <View
          style={[
            styles.playButton,
            {
              backgroundColor: theme.primary,
              borderColor: theme.accent,
            },
          ]}>
          <Ionicons name="play" size={28} color={theme.primaryText} style={styles.playIcon} />
        </View>
        <View
          style={[
            styles.tapPill,
            {
              backgroundColor: 'rgba(7, 18, 14, 0.78)',
              borderColor: theme.accent,
            },
          ]}>
          <Text style={[styles.tapPillText, { color: '#FAF7F2', fontFamily: Fonts.sans }]}>
            Tap to watch on YouTube
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: Radii.md,
    overflow: 'hidden',
    backgroundColor: '#0B1310',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(7, 18, 14, 0.35)',
  },
  overlayContent: {
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
  },
  playButton: {
    width: 68,
    height: 68,
    borderRadius: Radii.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 14,
    elevation: 4,
  },
  playIcon: {
    marginLeft: 3,
  },
  tapPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  tapPillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.88,
  },
});
