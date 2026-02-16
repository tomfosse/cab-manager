import { fontFamily, radius, space, touchTarget, typeScale } from '@cab/design-tokens'
import { useId } from 'react'
import { Platform, StyleSheet, TextInput, View, type TextInputProps } from 'react-native'
import { Text } from './text'
import { useTheme } from './theme'

export interface FieldProps extends TextInputProps {
  label: string
  error?: string | null
  hint?: string
}

export function Field({ label, error, hint, style, ...props }: FieldProps) {
  const { colors } = useTheme()
  const id = useId()
  return (
    <View style={styles.wrapper}>
      <Text nativeID={id} variant="caption" weight="medium" tone="muted">
        {label}
      </Text>
      <TextInput
        accessibilityLabelledBy={id}
        accessibilityLabel={label}
        placeholderTextColor={colors.textFaint}
        style={[
          styles.input,
          {
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : 'transparent',
            fontFamily: Platform.OS === 'web' ? fontFamily.web : fontFamily.regular,
          },
          style,
        ]}
        {...props}
      />
      {error ? (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone="faint">
          {hint}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrapper: { gap: space.xs },
  input: {
    ...typeScale.bodyLarge,
    minHeight: touchTarget + 4,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 1.5,
  },
})
