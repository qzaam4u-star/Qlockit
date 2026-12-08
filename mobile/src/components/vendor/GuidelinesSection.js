import { Text, View } from 'react-native';
import { colors, font } from '../../theme';
import { Btn, Panel, ui } from './ui';

// Partner Standards: the operating rules from qlockit.in/vendor/guidelines.
const RULES = [
  ['Accurate Item & Slot Setup', 'List dishes with honest descriptions, correct prices and realistic preparation times, so customers know what to expect.'],
  ['Maintain Real-Time Availability', 'Keep kitchen capacity and menu stock up to date (mark items sold out) to avoid delays and overbooking.'],
  ['Instant Confirmation & Token Verification', 'Accept orders quickly and check the customer’s token at the counter for a queue-free pickup.'],
  ['Zero Cancellation Commitment', 'Fewer cancellations raise your store rating, earn verified partner placement and keep customers coming back.'],
];

export default function GuidelinesSection({ onDone }) {
  return (
    <Panel title="Vendor Guidelines" sub="PARTNER STANDARDS · Essential operating rules for high ratings and fast, queue-free pickups.">
      {RULES.map(([title, text], i) => (
        <View key={title} style={[ui.card, ui.row, { alignItems: 'flex-start' }]}>
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: colors.onBrand, fontFamily: font.black }}>{i + 1}</Text>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={ui.strong}>{title}</Text>
            <Text style={[ui.muted, { lineHeight: 19 }]}>{text}</Text>
          </View>
        </View>
      ))}
      <Text style={ui.muted}>Need help? Call +91 6364399738 or email qlockitsupport@gmail.com.</Text>
      <Btn label="Go to Vendor Dashboard →" onPress={onDone} />
    </Panel>
  );
}
