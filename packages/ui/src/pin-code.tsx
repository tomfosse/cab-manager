import { radius, space } from '@cab/design-tokens'
import { StyleSheet, View } from 'react-native'
import { Text } from './text'
import { useTheme } from './theme'

export function PinCode({ pin }: { pin: string }) {
  const { colors } = useTheme()
  return (
    <View
      accessible
      accessibilityLabel={`Code de prise en charge ${pin.split('').join(' ')}`}
      style={styles.row}
    >
      {pin.split('').map((digit, index) => (
        <View key={index} style={[styles.digit, { backgroundColor: colors.accent }]}>
          <Text variant="display" weight="semibold" tabular style={{ color: colors.onAccent }}>
            {digit}
          </Text>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm },
  digit: {
    width: 52,
    height: 64,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
