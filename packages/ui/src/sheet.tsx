import { elevation, radius, space } from '@cab/design-tokens'
import { useLayoutEffect, useState, type ReactNode } from 'react'
import {
  Animated,
  Easing,
  PanResponder,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
  type PanResponderGestureState,
  type ViewStyle,
} from 'react-native'
import { useTheme } from './theme'

const SWIPE_DISTANCE = 48
const SWIPE_SPEED = 0.5
const RESISTANCE = 0.15
const useNativeDriver = Platform.OS !== 'web'
const webGestures =
  Platform.OS === 'web' ? ({ touchAction: 'pan-x', userSelect: 'none' } as ViewStyle) : null

export interface SheetProps {
  children: ReactNode
  style?: ViewStyle
  onOpen?: () => void
  onSwipeUp?: () => void
  onSwipeDown?: () => void
}

interface SheetMoves {
  onOpen?: () => void
  onSwipeUp?: () => void
  onSwipeDown?: () => void
  travel: number
}

class SheetGesture {
  readonly offset = new Animated.Value(0)
  private moves: SheetMoves = { travel: 0 }

  readonly responder = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
      (this.canRise() || this.canDrop()) && Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx) * 1.5,
    onPanResponderMove: (_, { dy }) => this.offset.setValue(this.follow(dy)),
    onPanResponderRelease: (_, gesture) => this.release(gesture),
    onPanResponderTerminate: () => this.settle(),
  })

  update(moves: SheetMoves) {
    this.moves = moves
  }

  private canRise() {
    return Boolean(this.moves.onOpen ?? this.moves.onSwipeUp)
  }

  private canDrop() {
    return Boolean(this.moves.onSwipeDown)
  }

  private follow(dy: number) {
    const allowed = dy < 0 ? this.canRise() : this.canDrop()
    return allowed ? dy : dy * RESISTANCE
  }

  private settle() {
    Animated.spring(this.offset, { toValue: 0, bounciness: 0, useNativeDriver }).start()
  }

  private release({ dy, vy }: PanResponderGestureState) {
    const { onOpen, onSwipeUp, onSwipeDown, travel } = this.moves
    const up = dy < -SWIPE_DISTANCE || vy < -SWIPE_SPEED
    const down = dy > SWIPE_DISTANCE || vy > SWIPE_SPEED
    if (up && onOpen) {
      Animated.timing(this.offset, {
        toValue: -travel,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver,
      }).start(({ finished }) => {
        if (finished) onOpen()
        setTimeout(() => this.offset.setValue(0), 400)
      })
      return
    }
    if (up && onSwipeUp) onSwipeUp()
    else if (down && onSwipeDown) onSwipeDown()
    this.settle()
  }
}

export function Sheet({ children, style, onOpen, onSwipeUp, onSwipeDown }: SheetProps) {
  const { colors } = useTheme()
  const { height } = useWindowDimensions()
  const [ownHeight, setOwnHeight] = useState(0)
  const [gesture] = useState(() => new SheetGesture())
  const draggable = Boolean(onOpen ?? onSwipeUp ?? onSwipeDown)

  useLayoutEffect(() => {
    gesture.update({ onOpen, onSwipeUp, onSwipeDown, travel: height - ownHeight })
  })

  return (
    <Animated.View
      onLayout={(event) => setOwnHeight(event.nativeEvent.layout.height)}
      style={[
        styles.sheet,
        elevation.sheet,
        { backgroundColor: colors.background, transform: [{ translateY: gesture.offset }] },
        draggable ? webGestures : null,
        style,
      ]}
      {...(draggable ? gesture.responder.panHandlers : null)}
    >
      <View style={[styles.handle, { backgroundColor: colors.border }]} />
      {children}
      {draggable ? (
        <View
          pointerEvents="none"
          style={[styles.skirt, { height, backgroundColor: colors.background }]}
        />
      ) : null}
    </Animated.View>
  )
}

export function Surface({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const { colors } = useTheme()
  return (
    <View style={[styles.surface, { backgroundColor: colors.surface }, style]}>{children}</View>
  )
}

const styles = StyleSheet.create({
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: space.xl,
    paddingTop: space.sm,
    paddingBottom: space.xxl,
    gap: space.lg,
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2 },
  skirt: { position: 'absolute', top: '100%', left: 0, right: 0 },
  surface: { borderRadius: radius.lg, padding: space.lg, gap: space.sm },
})
