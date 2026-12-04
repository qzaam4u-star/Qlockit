import { StyleSheet, Text, View } from 'react-native';
import { ORDER_STEPS } from '../state/AppStore';
import { colors, font } from '../theme';

const STEP_TEXT = {
  placed: { title: 'Order placed', hint: 'Waiting for the restaurant to accept' },
  accepted: { title: 'Accepted', hint: 'The restaurant has accepted your order' },
  preparing: { title: 'Preparing', hint: 'Your food is being freshly prepared' },
  ready: { title: 'Ready for pickup', hint: 'Show your token at the counter' },
  completed: { title: 'Completed', hint: 'Collected. Enjoy your meal!' },
};

function timeOf(order, status) {
  const h = order.history.find((x) => x.status === status);
  return h ? new Date(h.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : null;
}

// Placed -> Accepted -> Preparing -> Ready -> Completed.
export default function StatusTimeline({ order }) {
  const current = ORDER_STEPS.indexOf(order.status);
  return (
    <View>
      {ORDER_STEPS.map((step, i) => {
        const done = current >= i;
        const active = current === i && order.status !== 'completed';
        return (
          <View key={step} style={styles.row}>
            <View style={styles.rail}>
              <View style={[styles.dot, done && styles.dotDone, active && styles.dotActive]}>
                {done && !active ? <Text style={styles.tick}>✓</Text> : null}
              </View>
              {i < ORDER_STEPS.length - 1 ? <View style={[styles.line, current > i && styles.lineDone]} /> : null}
            </View>
            <View style={styles.text}>
              <Text style={[styles.title, !done && styles.muted]}>{STEP_TEXT[step].title}</Text>
              {active ? <Text style={styles.hint}>{STEP_TEXT[step].hint}</Text> : null}
            </View>
            {timeOf(order, step) ? <Text style={styles.time}>{timeOf(order, step)}</Text> : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', minHeight: 52 },
  rail: { width: 28, alignItems: 'center' },
  dot: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.border, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  dotDone: { backgroundColor: colors.open, borderColor: colors.open },
  dotActive: { backgroundColor: colors.primary, borderColor: colors.offerBg, borderWidth: 4 },
  tick: { color: '#fff', fontSize: 11, fontFamily: font.black },
  line: { flex: 1, width: 2, backgroundColor: colors.border, marginVertical: 2 },
  lineDone: { backgroundColor: colors.open },
  text: { flex: 1, paddingLeft: 10, paddingBottom: 12 },
  title: { fontSize: 15, fontFamily: font.bold, color: colors.text },
  muted: { color: colors.faint, fontFamily: font.semibold },
  hint: { marginTop: 2, fontSize: 13, fontFamily: font.regular, color: colors.muted },
  time: { fontSize: 12, fontFamily: font.regular, color: colors.muted },
});
