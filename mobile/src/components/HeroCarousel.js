import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, font, radius } from '../theme';

const AUTO_MS = 4500;

// Homepage carousel for offers, announcements and featured restaurants.
// Auto-slides every 4.5 s, pauses while the user swipes, dots + arrows for manual control.
// Each slide: { id, kicker, title, sub, cta, emoji, bg, fg, accent, onPress }
export default function HeroCarousel({ slides }) {
  const scrollRef = useRef(null);
  const paused = useRef(false);
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const count = slides.length;

  const goTo = (i) => {
    const next = (i + count) % count;
    setIndex(next);
    scrollRef.current?.scrollTo({ x: next * width, animated: true });
  };

  useEffect(() => {
    if (!width || count < 2) return undefined;
    const t = setInterval(() => {
      if (paused.current) return;
      setIndex((i) => {
        const next = (i + 1) % count;
        scrollRef.current?.scrollTo({ x: next * width, animated: true });
        return next;
      });
    }, AUTO_MS);
    return () => clearInterval(t);
  }, [width, count]);

  const onScroll = (e) => {
    if (!width) return;
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== index && i >= 0 && i < count) setIndex(i);
  };

  const wide = width >= 640;
  const height = wide ? 210 : 172;

  return (
    <View onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
      {width ? (
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={32}
          onScrollBeginDrag={() => { paused.current = true; }}
          onScrollEndDrag={() => { paused.current = false; }}
        >
          {slides.map((s) => (
            <View key={s.id} style={{ width, paddingHorizontal: 16 }}>
              <Pressable
                onPress={s.onPress}
                onHoverIn={() => { paused.current = true; }}
                onHoverOut={() => { paused.current = false; }}
                style={({ pressed }) => [styles.slide, { height, backgroundColor: s.bg }, pressed && { opacity: 0.94 }]}
                accessibilityRole="button"
                accessibilityLabel={`${s.title}. ${s.sub}`}
              >
                <View style={styles.textCol}>
                  <Text style={[styles.kicker, { color: s.accent }]} numberOfLines={1}>{s.kicker}</Text>
                  <Text style={[styles.title, { color: s.fg }, wide && { fontSize: 32 }]} numberOfLines={2}>{s.title}</Text>
                  <Text style={[styles.sub, { color: s.fg }]} numberOfLines={2}>{s.sub}</Text>
                  <View style={[styles.cta, { backgroundColor: s.accent }]}>
                    <Text style={[styles.ctaText, { color: s.bg }]}>{s.cta}</Text>
                    <Ionicons name="arrow-forward" size={14} color={s.bg} />
                  </View>
                </View>
                <View style={[styles.art, { backgroundColor: s.artBg ?? 'rgba(255,255,255,0.10)' }]}>
                  <Text style={{ fontSize: wide ? 72 : 56 }}>{s.emoji}</Text>
                </View>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      ) : (
        <View style={{ height }} />
      )}

      <View style={styles.controls}>
        {wide ? (
          <Pressable onPress={() => goTo(index - 1)} style={styles.arrow} accessibilityLabel="Previous slide">
            <Ionicons name="chevron-back" size={16} color={colors.navy} />
          </Pressable>
        ) : null}
        <View style={styles.dots}>
          {slides.map((s, i) => (
            <Pressable key={s.id} onPress={() => goTo(i)} hitSlop={6} accessibilityLabel={`Slide ${i + 1}`}>
              <View style={[styles.dot, i === index && styles.dotOn]} />
            </Pressable>
          ))}
        </View>
        {wide ? (
          <Pressable onPress={() => goTo(index + 1)} style={styles.arrow} accessibilityLabel="Next slide">
            <Ionicons name="chevron-forward" size={16} color={colors.navy} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  slide: { borderRadius: radius.lg, padding: 18, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  textCol: { flex: 1, paddingRight: 10 },
  kicker: { fontSize: 11, fontFamily: font.black, letterSpacing: 1.2 },
  title: { marginTop: 6, fontSize: 24, lineHeight: 28, fontFamily: font.display },
  sub: { marginTop: 4, fontSize: 13, fontFamily: font.medium, opacity: 0.85 },
  cta: { marginTop: 12, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  ctaText: { fontSize: 13, fontFamily: font.black },
  art: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 10 },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#CDD0E6' },
  dotOn: { width: 22, backgroundColor: colors.navy },
  arrow: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
});
