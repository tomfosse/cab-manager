import { radius, space } from '@cab/design-tokens'
import { RideMap } from '@cab/maps'
import { RoundButton, Sheet, Text, useTheme } from '@cab/ui'
import { formatClock } from '@cab/utils'
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake'
import { router } from 'expo-router'
import { UserRound, Wallet } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { config } from '../../src/config'
import { messageOf } from '../../src/lib/errors'
import { useSignedIn } from '../../src/session/session'
import { DutyPanel } from '../../src/shift/duty-panel'
import { OfferPanel } from '../../src/shift/offer-panel'
import { RidePanel } from '../../src/shift/ride-panel'
import { usePosition } from '../../src/shift/use-position'
import { useShift } from '../../src/shift/use-shift'

function useScreenOn(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    activateKeepAwakeAsync('shift').catch(() => undefined)
    return () => {
      deactivateKeepAwake('shift').catch(() => undefined)
    }
  }, [enabled])
}

export default function Shift() {
  const { cooperative, demoExpiresAt } = useSignedIn()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const [sheetHeight, setSheetHeight] = useState(260)
  const shift = useShift()
  const profile = shift.data
  const fix = usePosition(profile)
  const ride = profile?.activeRide ?? null
  const offer = ride ? null : (profile?.offer ?? null)
  const onDuty = profile?.availability === 'AVAILABLE' || profile?.availability === 'BUSY'
  useScreenOn(onDuty)

  return (
    <View style={styles.screen}>
      <RideMap
        styleUrl={config.mapStyleUrl}
        center={fix?.position ?? cooperative.center}
        driver={fix}
        pickup={ride?.status === 'IN_PROGRESS' ? null : (ride ?? offer)?.pickup.position}
        dropoff={(ride ?? offer)?.dropoff.position}
        route={ride ? (ride.approach ?? ride.route) : undefined}
        inset={{ top: insets.top + 64, bottom: sheetHeight }}
      />
      <View style={[styles.topBar, { top: insets.top + space.md }]} pointerEvents="box-none">
        <RoundButton label="Compte" onPress={() => router.push('/account')}>
          <UserRound size={20} color={colors.text} />
        </RoundButton>
        {demoExpiresAt ? (
          <View style={[styles.demo, { backgroundColor: colors.surfaceRaised }]}>
            <Text variant="caption" weight="medium">
              Démo, effacée à {formatClock(demoExpiresAt, cooperative.timeZone)}
            </Text>
          </View>
        ) : null}
        <RoundButton label="Mes gains" onPress={() => router.push('/earnings')}>
          <Wallet size={20} color={colors.text} />
        </RoundButton>
      </View>
      <View
        style={styles.bottom}
        onLayout={(event) => setSheetHeight(event.nativeEvent.layout.height)}
      >
        <Sheet style={{ paddingBottom: insets.bottom + space.xl }}>
          {!profile ? (
            shift.isError ? (
              <Text tone="danger">{messageOf(shift.error)}</Text>
            ) : (
              <ActivityIndicator />
            )
          ) : ride ? (
            <RidePanel key={ride.id} ride={ride} />
          ) : offer ? (
            <OfferPanel key={offer.id} offer={offer} />
          ) : (
            <DutyPanel profile={profile} />
          )}
        </Sheet>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topBar: {
    position: 'absolute',
    left: space.lg,
    right: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  demo: {
    paddingHorizontal: space.md,
    paddingVertical: space.xs + 2,
    borderRadius: radius.pill,
  },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0 },
})
