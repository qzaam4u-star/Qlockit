import { useEffect, useRef } from 'react';
import { FlatList, useWindowDimensions, View } from 'react-native';

const GAP = 10;
const SIDE = 16;

export function useCardWidth() {
  const { width } = useWindowDimensions();
  return Math.min(width - SIDE * 2 - 24, 380);
}

// Swipeable row of restaurant cards under the map. Swiping to a card reports its index
// (the screen selects that outlet and moves the map); selecting a pin scrolls here.
export default function CardCarousel({ items, keyOf, selectedIndex, onIndexChange, renderCard }) {
  const ref = useRef(null);
  const cardWidth = useCardWidth();
  const interval = cardWidth + GAP;

  useEffect(() => {
    if (selectedIndex >= 0 && selectedIndex < items.length) {
      ref.current?.scrollToOffset({ offset: selectedIndex * interval, animated: true });
    }
  }, [selectedIndex, interval, items.length]);

  return (
    <FlatList
      ref={ref}
      horizontal
      data={items}
      keyExtractor={keyOf}
      showsHorizontalScrollIndicator={false}
      snapToInterval={interval}
      decelerationRate="fast"
      disableIntervalMomentum
      contentContainerStyle={{ paddingHorizontal: SIDE }}
      ItemSeparatorComponent={() => <View style={{ width: GAP }} />}
      getItemLayout={(_, index) => ({ length: interval, offset: SIDE + index * interval, index })}
      onMomentumScrollEnd={(e) => {
        const i = Math.round(e.nativeEvent.contentOffset.x / interval);
        if (i !== selectedIndex && i >= 0 && i < items.length) onIndexChange(i);
      }}
      renderItem={({ item, index }) => <View style={{ width: cardWidth }}>{renderCard(item, index === selectedIndex)}</View>}
    />
  );
}
