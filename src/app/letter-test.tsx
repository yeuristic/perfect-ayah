import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import Head from 'expo-router/head';
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Fonts, getUthmaniFontFamily, MaxContentWidth, Radii, Spacing } from '@/constants/theme';
import { getSurahByNumber, SURAH_CATALOG, toArabicIndicNumber } from '@/data/surah-catalog';
import { useTheme } from '@/hooks/use-theme';
import { inspectAyahClusters, type AyahClusterInspection } from '@/utils/letter-quiz';
import { loadSurahAyahs, type UthmaniAyah } from '@/utils/quran-text';

type AyahFilterMode = 'all' | 'matched' | 'unmatched' | 'harakah-dependent' | 'general';
type TestFontMode = 'uthmani' | 'arabic' | 'system';
type HighlightScope = 'letter' | 'word';

type AnalyzedAyah = {
  ayah: UthmaniAyah;
  clusters: AyahClusterInspection[];
  matchedClusters: AyahClusterInspection[];
  harakahDependentCount: number;
  generalCount: number;
};

function formatCodepoints(str: string): string {
  if (!str) return '—';
  return Array.from(str)
    .map((ch) => `U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`)
    .join(' ');
}

export default function LetterTestScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const [selectedSurahNumber, setSelectedSurahNumber] = useState(1);
  const [ayahs, setAyahs] = useState<UthmaniAyah[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [surahPickerOpen, setSurahPickerOpen] = useState(false);
  const [surahSearch, setSurahSearch] = useState('');

  const [filterMode, setFilterMode] = useState<AyahFilterMode>('all');
  const [selectedRuleLabel, setSelectedRuleLabel] = useState<string | null>(null);
  const [fontMode, setFontMode] = useState<TestFontMode>('uthmani');
  const [highlightScope, setHighlightScope] = useState<HighlightScope>('letter');
  const [ayahSearch, setAyahSearch] = useState('');

  const [expandedAyahs, setExpandedAyahs] = useState<Record<number, boolean>>({});
  const [selectedClusterKey, setSelectedClusterKey] = useState<string | null>(null);

  const selectedSurah = getSurahByNumber(selectedSurahNumber);

  const fetchSurah = useCallback(async (surahNum: number) => {
    setLoading(true);
    setErrorMessage(null);
    setExpandedAyahs({});
    setSelectedClusterKey(null);
    setSelectedRuleLabel(null);
    try {
      const loaded = await loadSurahAyahs(surahNum);
      setAyahs(loaded);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to load surah text.');
      setAyahs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSurah(selectedSurahNumber);
  }, [fetchSurah, selectedSurahNumber]);

  const analyzedAyahs = useMemo<AnalyzedAyah[]>(() => {
    return ayahs.map((ayah) => {
      const clusters = inspectAyahClusters(ayah.rawText);
      const matchedClusters = clusters.filter((c) => c.isMatched);
      const harakahDependentCount = matchedClusters.filter(
        (c) => c.ruleType === 'harakah-dependent'
      ).length;
      const generalCount = matchedClusters.filter((c) => c.ruleType === 'general').length;
      return {
        ayah,
        clusters,
        matchedClusters,
        harakahDependentCount,
        generalCount,
      };
    });
  }, [ayahs]);

  const surahStats = useMemo(() => {
    let totalClusters = 0;
    let totalMatched = 0;
    let harakahDependent = 0;
    let general = 0;
    const ruleCounts = new Map<string, number>();

    for (const item of analyzedAyahs) {
      totalClusters += item.clusters.length;
      totalMatched += item.matchedClusters.length;
      harakahDependent += item.harakahDependentCount;
      general += item.generalCount;
      for (const match of item.matchedClusters) {
        if (match.ruleLabel) {
          ruleCounts.set(match.ruleLabel, (ruleCounts.get(match.ruleLabel) ?? 0) + 1);
        }
      }
    }

    const ruleBreakdown = Array.from(ruleCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);

    return {
      totalAyahs: analyzedAyahs.length,
      textSource: analyzedAyahs[0]?.ayah.source ?? null,
      totalClusters,
      totalMatched,
      harakahDependent,
      general,
      ruleBreakdown,
    };
  }, [analyzedAyahs]);

  const filteredAyahs = useMemo(() => {
    const query = ayahSearch.trim();
    return analyzedAyahs.filter((item) => {
      if (query) {
        const isNum = /^\d+$/.test(query);
        if (isNum) {
          if (item.ayah.ayah !== Number(query)) return false;
        } else if (!item.ayah.rawText.includes(query)) {
          return false;
        }
      }

      if (filterMode === 'matched' && item.matchedClusters.length === 0) return false;
      if (filterMode === 'unmatched' && item.matchedClusters.length > 0) return false;
      if (filterMode === 'harakah-dependent' && item.harakahDependentCount === 0) return false;
      if (filterMode === 'general' && item.generalCount === 0) return false;

      if (
        selectedRuleLabel &&
        !item.matchedClusters.some((c) => c.ruleLabel === selectedRuleLabel)
      ) {
        return false;
      }

      return true;
    });
  }, [analyzedAyahs, ayahSearch, filterMode, selectedRuleLabel]);

  const filteredSurahs = useMemo(() => {
    const q = surahSearch.trim().toLowerCase();
    if (!q) return SURAH_CATALOG;
    return SURAH_CATALOG.filter(
      (s) =>
        String(s.surahNumber) === q ||
        s.name.toLowerCase().includes(q) ||
        s.meaning.toLowerCase().includes(q)
    );
  }, [surahSearch]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/verify');
    }
  };

  const toggleExpandAyah = (ayahNumber: number) => {
    setExpandedAyahs((prev) => ({ ...prev, [ayahNumber]: !prev[ayahNumber] }));
  };

  const resolveDisplayFont = useCallback(
    (source: UthmaniAyah['source']) => {
      if (fontMode === 'arabic') return Fonts.arabic;
      if (fontMode === 'system') return undefined;
      return getUthmaniFontFamily(source);
    },
    [fontMode]
  );

  const renderHighlightedAyahText = (item: AnalyzedAyah) => {
    const { ayah, matchedClusters } = item;
    const rawText = ayah.rawText;
    const displayFont = resolveDisplayFont(ayah.source);

    const visibleMatches = selectedRuleLabel
      ? matchedClusters.filter((c) => c.ruleLabel === selectedRuleLabel)
      : matchedClusters;

    if (highlightScope === 'word') {
      const wordMatchMap = new Map<number, AyahClusterInspection[]>();
      for (const c of visibleMatches) {
        const list = wordMatchMap.get(c.wordIndex) ?? [];
        list.push(c);
        wordMatchMap.set(c.wordIndex, list);
      }

      const tokens = rawText.split(/(\s+)/);
      let wordIdx = -1;
      const ARABIC_BASE_RE = /[\u0621-\u063A\u0641-\u064A\u0671]/;

      return (
        <Text
          style={[
            styles.arabicText,
            {
              color: theme.text,
              fontFamily: displayFont,
            },
          ]}>
          {tokens.map((token, idx) => {
            if (!token || /^\s+$/.test(token)) {
              return <Fragment key={idx}>{token}</Fragment>;
            }
            if (ARABIC_BASE_RE.test(token)) {
              wordIdx++;
            }
            const wordMatches = ARABIC_BASE_RE.test(token) ? wordMatchMap.get(wordIdx) : undefined;
            if (!wordMatches || wordMatches.length === 0) {
              return <Fragment key={idx}>{token}</Fragment>;
            }

            const firstMatch = wordMatches[0]!;
            const key = `${ayah.ayah}:${firstMatch.charIndexInAyah}`;
            const isSelected = wordMatches.some(
              (m) => `${ayah.ayah}:${m.charIndexInAyah}` === selectedClusterKey
            );
            const hasHarakahDep = wordMatches.some((m) => m.ruleType === 'harakah-dependent');
            const highlightColor = hasHarakahDep ? theme.accent : theme.primary;

            return (
              <Text
                key={key}
                onPress={() => setSelectedClusterKey(isSelected ? null : key)}
                style={{
                  color: highlightColor,
                  textDecorationLine: isSelected ? 'underline' : 'none',
                }}>
                {token}
              </Text>
            );
          })}
          {'  '}
          <Text style={[styles.ayahMarker, { color: theme.accent, fontFamily: displayFont }]}>
            ﴿{toArabicIndicNumber(ayah.ayah)}﴾
          </Text>
        </Text>
      );
    }

    const segments: React.ReactNode[] = [];
    let cursor = 0;

    for (const cluster of visibleMatches) {
      if (cluster.charIndexInAyah < cursor) continue;
      if (cluster.charIndexInAyah > cursor) {
        segments.push(rawText.slice(cursor, cluster.charIndexInAyah));
      }

      const key = `${ayah.ayah}:${cluster.charIndexInAyah}`;
      const isSelected = selectedClusterKey === key;
      const isHarakahDependent = cluster.ruleType === 'harakah-dependent';
      const highlightColor = isHarakahDependent ? theme.accent : theme.primary;

      segments.push(
        <Text
          key={key}
          onPress={() => setSelectedClusterKey(isSelected ? null : key)}
          style={{
            color: highlightColor,
            textDecorationLine: isSelected ? 'underline' : 'none',
          }}>
          {cluster.segment}
        </Text>
      );

      cursor = cluster.charIndexInAyah + cluster.segment.length;
    }

    if (cursor < rawText.length) {
      segments.push(rawText.slice(cursor));
    }

    return (
      <Text
        style={[
          styles.arabicText,
          {
            color: theme.text,
            fontFamily: displayFont,
          },
        ]}>
        {segments.map((seg, idx) => (
          <Fragment key={idx}>{seg}</Fragment>
        ))}
        {'  '}
        <Text style={[styles.ayahMarker, { color: theme.accent, fontFamily: displayFont }]}>
          ﴿{toArabicIndicNumber(ayah.ayah)}﴾
        </Text>
      </Text>
    );
  };

  const renderAyahCard = ({ item }: { item: AnalyzedAyah }) => {
    const { ayah, clusters, matchedClusters } = item;
    const isExpanded = Boolean(expandedAyahs[ayah.ayah]);
    const uthmaniFont = getUthmaniFontFamily(ayah.source);

    const activeCluster = clusters.find(
      (c) => `${ayah.ayah}:${c.charIndexInAyah}` === selectedClusterKey
    );

    return (
      <View
        style={[
          styles.ayahCard,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}>
        <View style={styles.ayahCardHeader}>
          <View style={styles.ayahHeaderLeft}>
            <View style={[styles.ayahNumBadge, { backgroundColor: theme.surfaceTinted }]}>
              <Text style={[styles.ayahNumText, { color: theme.text, fontFamily: Fonts.sans }]}>
                Ayah {ayah.ayah}
              </Text>
            </View>
            <View
              style={[
                styles.matchCountBadge,
                {
                  backgroundColor:
                    matchedClusters.length > 0 ? theme.primarySoft : theme.surfaceTinted,
                },
              ]}>
              <Text
                style={[
                  styles.matchCountText,
                  {
                    color: matchedClusters.length > 0 ? theme.primary : theme.textMuted,
                    fontFamily: Fonts.sans,
                  },
                ]}>
                {matchedClusters.length} matched / {clusters.length} letters
              </Text>
            </View>
          </View>

          <Pressable
            onPress={() => toggleExpandAyah(ayah.ayah)}
            style={({ pressed }) => [
              styles.inspectBtn,
              {
                borderColor: theme.borderStrong,
                backgroundColor: isExpanded ? theme.primarySoft : theme.background,
              },
              pressed && styles.pressed,
            ]}>
            <Ionicons
              name={isExpanded ? 'chevron-up' : 'code-slash-outline'}
              size={14}
              color={isExpanded ? theme.primary : theme.textSecondary}
            />
            <Text
              style={[
                styles.inspectBtnText,
                {
                  color: isExpanded ? theme.primary : theme.textSecondary,
                  fontFamily: Fonts.sans,
                },
              ]}>
              {isExpanded ? 'Hide All' : 'Inspect All'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.arabicBox}>{renderHighlightedAyahText(item)}</View>

        {matchedClusters.length > 0 && (
          <View style={styles.chipsWrap}>
            {matchedClusters.map((c) => {
              const key = `${ayah.ayah}:${c.charIndexInAyah}`;
              const isSelected = selectedClusterKey === key;
              const isHarakahDep = c.ruleType === 'harakah-dependent';
              const badgeColor = isHarakahDep ? theme.accent : theme.primary;
              const badgeBg = isHarakahDep ? theme.accentSoft : theme.primarySoft;

              return (
                <Pressable
                  key={key}
                  onPress={() => setSelectedClusterKey(isSelected ? null : key)}
                  style={({ pressed }) => [
                    styles.clusterChip,
                    {
                      backgroundColor: badgeBg,
                      borderColor: isSelected ? badgeColor : 'transparent',
                    },
                    pressed && styles.pressed,
                  ]}>
                  <Text
                    style={[
                      styles.clusterChipArabic,
                      { color: badgeColor, fontFamily: uthmaniFont },
                    ]}>
                    {c.segment}
                  </Text>
                  <Text
                    style={[
                      styles.clusterChipMeta,
                      { color: theme.textSecondary, fontFamily: Fonts.sans },
                    ]}>
                    {c.ruleLabel}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {activeCluster && (
          <View
            style={[
              styles.detailBox,
              { backgroundColor: theme.surfaceTinted, borderColor: theme.borderStrong },
            ]}>
            <View style={styles.detailHeader}>
              <Text style={[styles.detailTitle, { color: theme.text, fontFamily: Fonts.sans }]}>
                Cluster Detail (Word #{activeCluster.wordIndex + 1}, Char #{activeCluster.charIndexInAyah})
              </Text>
              <Pressable onPress={() => setSelectedClusterKey(null)}>
                <Ionicons name="close-circle" size={18} color={theme.textMuted} />
              </Pressable>
            </View>
            <View style={styles.detailGrid}>
              <Text style={[styles.detailLine, { color: theme.textSecondary, fontFamily: Fonts.mono }]}>
                Segment: &quot;{activeCluster.segment}&quot; ({formatCodepoints(activeCluster.segment)})
              </Text>
              <Text style={[styles.detailLine, { color: theme.textSecondary, fontFamily: Fonts.mono }]}>
                Base: {activeCluster.baseChar} ({formatCodepoints(activeCluster.baseChar)}) → Normalized:{' '}
                {activeCluster.normalizedBaseChar}
              </Text>
              <Text style={[styles.detailLine, { color: theme.textSecondary, fontFamily: Fonts.mono }]}>
                Harakat: {activeCluster.harakatSequence || '∅'} (
                {formatCodepoints(activeCluster.harakatSequence)}) | Primary:{' '}
                {activeCluster.primaryHarakah || '∅ (treated as sukun)'}
              </Text>
              <Text style={[styles.detailLine, { color: theme.textSecondary, fontFamily: Fonts.mono }]}>
                Rule: {activeCluster.ruleType ?? 'none'} {activeCluster.ruleLabel ? `(${activeCluster.ruleLabel})` : ''}
              </Text>
              {activeCluster.options && (
                <Text style={[styles.detailLine, { color: theme.text, fontFamily: Fonts.sans }]}>
                  Quiz Options: {activeCluster.options.join('  ·  ')}
                </Text>
              )}
            </View>
          </View>
        )}

        {isExpanded && (
          <View
            style={[
              styles.allClustersBox,
              { backgroundColor: theme.background, borderColor: theme.border },
            ]}>
            <Text style={[styles.allClustersTitle, { color: theme.textSecondary, fontFamily: Fonts.sans }]}>
              All Letter Clusters ({clusters.length}) — tap any to inspect
            </Text>
            <View style={styles.allClustersGrid}>
              {clusters.map((c) => {
                const key = `${ayah.ayah}:${c.charIndexInAyah}`;
                const isSelected = selectedClusterKey === key;
                const isHarakahDep = c.ruleType === 'harakah-dependent';
                const borderColor = isSelected
                  ? theme.text
                  : c.isMatched
                    ? isHarakahDep
                      ? theme.accent
                      : theme.primary
                    : theme.border;
                const bg = c.isMatched
                  ? isHarakahDep
                    ? theme.accentSoft
                    : theme.primarySoft
                  : theme.surface;

                return (
                  <Pressable
                    key={key}
                    onPress={() => setSelectedClusterKey(isSelected ? null : key)}
                    style={[
                      styles.miniClusterPill,
                      { backgroundColor: bg, borderColor },
                    ]}>
                    <Text
                      style={[
                        styles.miniClusterArabic,
                        { color: theme.text, fontFamily: uthmaniFont },
                      ]}>
                      {c.segment}
                    </Text>
                    <Text
                      style={[
                        styles.miniClusterCode,
                        { color: theme.textMuted, fontFamily: Fonts.mono },
                      ]}>
                      w{c.wordIndex + 1}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
      </View>
    );
  };

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: theme.background,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        },
      ]}>
      <Head>
        <title>Letter Verification Smoke Test — Perfect Ayah</title>
      </Head>

      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <View style={styles.headerInner}>
          <Pressable
            onPress={handleBack}
            style={({ pressed }) => [
              styles.backBtn,
              { backgroundColor: theme.surface, borderColor: theme.border },
              pressed && styles.pressed,
            ]}>
            <Ionicons name="arrow-back" size={18} color={theme.text} />
          </Pressable>

          <View style={styles.headerTitleWrap}>
            <Text style={[styles.headerTitle, { color: theme.text, fontFamily: Fonts.serif }]}>
              Letter Verification Smoke Test
            </Text>
            <Text style={[styles.headerSubtitle, { color: theme.textSecondary, fontFamily: Fonts.sans }]}>
              Highlight & inspect letters flagged by letter-quiz.ts
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.controlsContainer}>
        <View style={styles.surahSelectorRow}>
          <Pressable
            disabled={selectedSurahNumber <= 1}
            onPress={() => setSelectedSurahNumber((n) => Math.max(1, n - 1))}
            style={({ pressed }) => [
              styles.stepBtn,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                opacity: selectedSurahNumber <= 1 ? 0.4 : 1,
              },
              pressed && styles.pressed,
            ]}>
            <Ionicons name="chevron-back" size={18} color={theme.text} />
          </Pressable>

          <Pressable
            onPress={() => setSurahPickerOpen(true)}
            style={({ pressed }) => [
              styles.surahPickerBtn,
              { backgroundColor: theme.surface, borderColor: theme.borderStrong },
              pressed && styles.pressed,
            ]}>
            <View style={styles.surahPickerTextWrap}>
              <Text style={[styles.surahPickerLabel, { color: theme.textMuted, fontFamily: Fonts.sans }]}>
                SELECTED SURAH
              </Text>
              <Text style={[styles.surahPickerValue, { color: theme.text, fontFamily: Fonts.serif }]}>
                {selectedSurahNumber}. {selectedSurah?.name ?? ''} ({selectedSurah?.verses ?? 0} ayahs)
              </Text>
            </View>
            <Ionicons name="chevron-down" size={18} color={theme.textSecondary} />
          </Pressable>

          <Pressable
            disabled={selectedSurahNumber >= 114}
            onPress={() => setSelectedSurahNumber((n) => Math.min(114, n + 1))}
            style={({ pressed }) => [
              styles.stepBtn,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                opacity: selectedSurahNumber >= 114 ? 0.4 : 1,
              },
              pressed && styles.pressed,
            ]}>
            <Ionicons name="chevron-forward" size={18} color={theme.text} />
          </Pressable>
        </View>

        {!loading && !errorMessage && (
          <>
            <View
              style={[
                styles.statsBar,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}>
              <Text style={[styles.statsText, { color: theme.text, fontFamily: Fonts.sans }]}>
                <Text style={{ fontWeight: '700' }}>{surahStats.totalMatched}</Text> matched /{' '}
                {surahStats.totalClusters} letters ({surahStats.totalAyahs} ayahs · source:{' '}
                {surahStats.textSource ?? '—'})
              </Text>
              <View style={styles.legendRow}>
                <View style={[styles.legendPill, { backgroundColor: theme.accentSoft }]}>
                  <Text style={[styles.legendText, { color: theme.accent, fontFamily: Fonts.sans }]}>
                    Harakah-dependent: {surahStats.harakahDependent}
                  </Text>
                </View>
                <View style={[styles.legendPill, { backgroundColor: theme.primarySoft }]}>
                  <Text style={[styles.legendText, { color: theme.primary, fontFamily: Fonts.sans }]}>
                    General: {surahStats.general}
                  </Text>
                </View>
              </View>
              <View style={styles.legendRow}>
                {(
                  [
                    ['letter', 'Highlight: Letter'],
                    ['word', 'Highlight: Word'],
                  ] as Array<[HighlightScope, string]>
                ).map(([scope, label]) => {
                  const active = highlightScope === scope;
                  return (
                    <Pressable
                      key={scope}
                      onPress={() => setHighlightScope(scope)}
                      style={[
                        styles.legendPill,
                        {
                          backgroundColor: active ? theme.primary : theme.background,
                          borderWidth: 1,
                          borderColor: active ? theme.primary : theme.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.legendText,
                          {
                            color: active ? theme.primaryText : theme.textSecondary,
                            fontFamily: Fonts.sans,
                          },
                        ]}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
                {(
                  [
                    ['uthmani', 'Font: Uthmani'],
                    ['arabic', 'Font: Amiri'],
                    ['system', 'Font: System'],
                  ] as Array<[TestFontMode, string]>
                ).map(([mode, label]) => {
                  const active = fontMode === mode;
                  return (
                    <Pressable
                      key={mode}
                      onPress={() => setFontMode(mode)}
                      style={[
                        styles.legendPill,
                        {
                          backgroundColor: active ? theme.accent : theme.background,
                          borderWidth: 1,
                          borderColor: active ? theme.accent : theme.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.legendText,
                          {
                            color: active ? theme.primaryText : theme.textSecondary,
                            fontFamily: Fonts.sans,
                          },
                        ]}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.filterRow}>
              <TextInput
                value={ayahSearch}
                onChangeText={setAyahSearch}
                placeholder="Filter ayah # or Arabic text..."
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.searchInput,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    color: theme.text,
                    fontFamily: Fonts.sans,
                  },
                ]}
              />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterPillsRow}>
              {(
                [
                  ['all', `All (${analyzedAyahs.length})`],
                  ['matched', 'Has Matches'],
                  ['unmatched', '0 Matches'],
                  ['harakah-dependent', 'Harakah-Dep'],
                  ['general', 'General'],
                ] as Array<[AyahFilterMode, string]>
              ).map(([mode, label]) => {
                const active = filterMode === mode;
                return (
                  <Pressable
                    key={mode}
                    onPress={() => setFilterMode(mode)}
                    style={[
                      styles.filterPill,
                      {
                        backgroundColor: active ? theme.primary : theme.surface,
                        borderColor: active ? theme.primary : theme.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.filterPillText,
                        {
                          color: active ? theme.primaryText : theme.textSecondary,
                          fontFamily: Fonts.sans,
                        },
                      ]}>
                      {label}
                    </Text>
                  </Pressable>
                );
              })}

              {surahStats.ruleBreakdown.map((rule) => {
                const active = selectedRuleLabel === rule.label;
                return (
                  <Pressable
                    key={rule.label}
                    onPress={() =>
                      setSelectedRuleLabel((prev) => (prev === rule.label ? null : rule.label))
                    }
                    style={[
                      styles.filterPill,
                      {
                        backgroundColor: active ? theme.accent : theme.surface,
                        borderColor: active ? theme.accent : theme.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.filterPillText,
                        {
                          color: active ? theme.primaryText : theme.textSecondary,
                          fontFamily: Fonts.sans,
                        },
                      ]}>
                      {rule.label} ({rule.count})
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </>
        )}
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.stateText, { color: theme.textSecondary, fontFamily: Fonts.sans }]}>
            Loading Surah {selectedSurahNumber}...
          </Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.centerState}>
          <Ionicons name="alert-circle-outline" size={32} color={theme.error} />
          <Text style={[styles.stateText, { color: theme.error, fontFamily: Fonts.sans }]}>
            {errorMessage}
          </Text>
          <Pressable
            onPress={() => void fetchSurah(selectedSurahNumber)}
            style={[styles.retryBtn, { backgroundColor: theme.primary }]}>
            <Text style={[styles.retryBtnText, { color: theme.primaryText, fontFamily: Fonts.sans }]}>
              Retry
            </Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={filteredAyahs}
          keyExtractor={(item) => `${item.ayah.surah}:${item.ayah.ayah}`}
          renderItem={renderAyahCard}
          contentContainerStyle={styles.listContent}
          initialNumToRender={12}
          maxToRenderPerBatch={16}
          windowSize={7}
          ListEmptyComponent={
            <View style={styles.centerState}>
              <Text style={[styles.stateText, { color: theme.textMuted, fontFamily: Fonts.sans }]}>
                No ayahs match the current filter.
              </Text>
            </View>
          }
        />
      )}

      <Modal
        visible={surahPickerOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setSurahPickerOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              {
                backgroundColor: theme.background,
                borderColor: theme.border,
                paddingBottom: insets.bottom + Spacing.three,
              },
            ]}>
            <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
              <Text style={[styles.modalTitle, { color: theme.text, fontFamily: Fonts.serif }]}>
                Select Surah
              </Text>
              <Pressable onPress={() => setSurahPickerOpen(false)}>
                <Ionicons name="close" size={24} color={theme.text} />
              </Pressable>
            </View>

            <View style={styles.modalSearchWrap}>
              <TextInput
                value={surahSearch}
                onChangeText={setSurahSearch}
                placeholder="Search by surah number or name..."
                placeholderTextColor={theme.textMuted}
                autoFocus
                style={[
                  styles.searchInput,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    color: theme.text,
                    fontFamily: Fonts.sans,
                  },
                ]}
              />
            </View>

            <FlatList
              data={filteredSurahs}
              keyExtractor={(item) => String(item.surahNumber)}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => {
                const isSelected = item.surahNumber === selectedSurahNumber;
                return (
                  <Pressable
                    onPress={() => {
                      setSelectedSurahNumber(item.surahNumber);
                      setSurahPickerOpen(false);
                      setSurahSearch('');
                    }}
                    style={({ pressed }) => [
                      styles.surahOption,
                      {
                        backgroundColor: isSelected ? theme.primarySoft : theme.surface,
                        borderColor: isSelected ? theme.primary : theme.border,
                      },
                      pressed && styles.pressed,
                    ]}>
                    <Text
                      style={[
                        styles.surahOptionNum,
                        { color: isSelected ? theme.primary : theme.textMuted, fontFamily: Fonts.sans },
                      ]}>
                      {item.surahNumber}
                    </Text>
                    <View style={styles.surahOptionBody}>
                      <Text
                        style={[
                          styles.surahOptionName,
                          { color: theme.text, fontFamily: Fonts.serif },
                        ]}>
                        {item.name}
                      </Text>
                      <Text
                        style={[
                          styles.surahOptionMeta,
                          { color: theme.textSecondary, fontFamily: Fonts.sans },
                        ]}>
                        {item.meaning} · {item.verses} ayahs
                      </Text>
                    </View>
                    {isSelected && <Ionicons name="checkmark" size={18} color={theme.primary} />}
                  </Pressable>
                );
              }}
              contentContainerStyle={styles.modalListContent}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    borderBottomWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  headerInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: Radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
  },
  headerSubtitle: {
    fontSize: 13,
  },
  controlsContainer: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    gap: Spacing.two,
  },
  surahSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  stepBtn: {
    width: 42,
    height: 48,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  surahPickerBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  surahPickerTextWrap: {
    flex: 1,
  },
  surahPickerLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  surahPickerValue: {
    fontSize: 16,
    fontWeight: '600',
  },
  statsBar: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: Spacing.two,
    gap: Spacing.one,
  },
  statsText: {
    fontSize: 13,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  legendPill: {
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.two,
    paddingVertical: 3,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '600',
  },
  filterRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  searchInput: {
    flex: 1,
    height: 40,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    fontSize: 14,
  },
  filterPillsRow: {
    gap: Spacing.one,
    paddingBottom: Spacing.one,
  },
  filterPill: {
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: Spacing.two,
    paddingVertical: 6,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  listContent: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.three,
    gap: Spacing.three,
  },
  ayahCard: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  ayahCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  ayahHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.one,
    flex: 1,
  },
  ayahNumBadge: {
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
  },
  ayahNumText: {
    fontSize: 12,
    fontWeight: '700',
  },
  matchCountBadge: {
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
  },
  matchCountText: {
    fontSize: 12,
    fontWeight: '600',
  },
  inspectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
  },
  inspectBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  arabicBox: {
    paddingVertical: Spacing.one,
  },
  arabicText: {
    fontSize: 28,
    lineHeight: 52,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  ayahMarker: {
    fontSize: 22,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  clusterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: Radii.sm,
    borderWidth: 1.5,
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
  },
  clusterChipArabic: {
    fontSize: 20,
    lineHeight: 28,
  },
  clusterChipMeta: {
    fontSize: 11,
    fontWeight: '600',
  },
  detailBox: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: Spacing.two,
    gap: Spacing.one,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  detailGrid: {
    gap: 3,
  },
  detailLine: {
    fontSize: 12,
  },
  allClustersBox: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: Spacing.two,
    gap: Spacing.two,
  },
  allClustersTitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  allClustersGrid: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  miniClusterPill: {
    borderRadius: Radii.sm,
    borderWidth: 1,
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
    alignItems: 'center',
    minWidth: 42,
  },
  miniClusterArabic: {
    fontSize: 20,
    lineHeight: 28,
  },
  miniClusterCode: {
    fontSize: 10,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.five,
    gap: Spacing.two,
  },
  stateText: {
    fontSize: 14,
    textAlign: 'center',
  },
  retryBtn: {
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  retryBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    maxHeight: '85%',
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
  },
  modalSearchWrap: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    height: 56,
  },
  modalListContent: {
    padding: Spacing.three,
    gap: Spacing.one,
  },
  surahOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: Spacing.two,
  },
  surahOptionNum: {
    width: 32,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
  },
  surahOptionBody: {
    flex: 1,
  },
  surahOptionName: {
    fontSize: 16,
    fontWeight: '600',
  },
  surahOptionMeta: {
    fontSize: 12,
  },
  pressed: {
    opacity: 0.75,
  },
});
