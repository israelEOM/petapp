import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '@/theme';
import { Mascot } from './Mascot';

/** A lock-screen style card showing what a message from Pipoca looks like, before asking permission. */
export function NotificationPreview({ title, body }: { title: string; body: string }) {
  return (
    <View style={styles.card} accessible accessibilityLabel={`Exemplo de notificação. ${title}: ${body}`}>
      <View style={styles.icon}>
        <Mascot size={40} shadow={false} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.top}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.when}>agora</Text>
        </View>
        <Text style={styles.body}>{body}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: 22,
    padding: 14,
    shadowColor: colors.ink,
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  top: { flexDirection: 'row', justifyContent: 'space-between' },
  title: { fontFamily: fonts.black, fontSize: 14, color: colors.ink },
  when: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  body: { fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: colors.ink },
});
