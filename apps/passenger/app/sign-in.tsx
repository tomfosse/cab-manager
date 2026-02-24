import { space } from '@cab/design-tokens'
import { Button, Field, Text, useTheme } from '@cab/ui'
import { router } from 'expo-router'
import { ArrowLeft } from 'lucide-react-native'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { RoundButton } from '../src/components/round-button'
import { messageOf } from '../src/lib/errors'
import { useSession } from '../src/session/session'

export default function SignIn() {
  const { requestCode, verifyCode } = useSession()
  const { colors } = useTheme()
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [challengeId, setChallengeId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (failure) {
      setError(messageOf(failure))
    } finally {
      setBusy(false)
    }
  }

  const sendCode = () =>
    run(async () => {
      setChallengeId(await requestCode(email.trim()))
      setCode('')
    })

  const confirm = () => run(() => verifyCode(challengeId!, code, name.trim() || undefined))

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <RoundButton label="Retour" onPress={() => router.back()}>
            <ArrowLeft size={20} color={colors.text} />
          </RoundButton>
          {challengeId ? (
            <View style={styles.form}>
              <Text variant="headline" weight="semibold">
                Saisissez le code reçu
              </Text>
              <Text tone="muted">Un code à 6 chiffres vient d’être envoyé à {email.trim()}.</Text>
              <Field
                label="Code"
                value={code}
                onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))}
                keyboardType="number-pad"
                textContentType="oneTimeCode"
                autoComplete="one-time-code"
                autoFocus
                error={error}
              />
              <Field
                label="Votre prénom"
                hint="Affiché au chauffeur pour vous reconnaître"
                value={name}
                onChangeText={setName}
                autoComplete="given-name"
                textContentType="givenName"
              />
              <Button
                label="Se connecter"
                wide
                busy={busy}
                disabled={code.length !== 6}
                onPress={confirm}
              />
              <Button label="Recevoir un nouveau code" variant="quiet" wide onPress={sendCode} />
            </View>
          ) : (
            <View style={styles.form}>
              <Text variant="headline" weight="semibold">
                Connexion
              </Text>
              <Text tone="muted">Pas de mot de passe : nous vous envoyons un code par e-mail.</Text>
              <Field
                label="Adresse e-mail"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                textContentType="emailAddress"
                autoFocus
                error={error}
                onSubmitEditing={sendCode}
              />
              <Button
                label="Recevoir un code"
                wide
                busy={busy}
                disabled={!email.includes('@')}
                onPress={sendCode}
              />
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    padding: space.xxl,
    gap: space.xxl,
  },
  form: { gap: space.lg },
})
