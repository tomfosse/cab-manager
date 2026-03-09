import type { PressableStateCallbackType } from 'react-native'

export function isHovered(state: PressableStateCallbackType) {
  return (state as PressableStateCallbackType & { hovered?: boolean }).hovered === true
}
