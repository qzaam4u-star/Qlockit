import { StyleSheet, View } from 'react-native';
import { colors } from '../theme';

// Standard Indian food mark: green square with dot = veg, red square with triangle = non-veg.
export default function VegMark({ veg, size = 14 }) {
  const color = veg ? colors.veg : colors.nonVeg;
  const inner = size * 0.45;
  return (
    <View style={[styles.box, { width: size, height: size, borderColor: color }]}>
      {veg ? (
        <View style={{ width: inner, height: inner, borderRadius: inner / 2, backgroundColor: color }} />
      ) : (
        <View
          style={{
            width: 0,
            height: 0,
            borderLeftWidth: inner / 2,
            borderRightWidth: inner / 2,
            borderBottomWidth: inner,
            borderLeftColor: 'transparent',
            borderRightColor: 'transparent',
            borderBottomColor: color,
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1.5, borderRadius: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
});
