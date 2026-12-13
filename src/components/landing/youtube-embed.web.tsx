import { StyleSheet, View } from 'react-native';

import { Radii } from '@/constants/theme';

export type YouTubeEmbedProps = {
  videoId: string;
  title: string;
};

/**
 * Renders a privacy-enhanced responsive 16:9 YouTube iframe on web and SSR.
 */
export function YouTubeEmbed({ videoId, title }: YouTubeEmbedProps) {
  return (
    <View style={styles.container}>
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${videoId}?rel=0`}
        title={title}
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
        style={{
          width: '100%',
          height: '100%',
          border: 0,
          display: 'block',
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: Radii.md,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
});
