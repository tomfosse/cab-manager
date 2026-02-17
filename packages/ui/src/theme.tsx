import { schemes, type ColorScheme, type SchemeName } from '@cab/design-tokens'
import { createContext, use, type ReactNode } from 'react'
import { useColorScheme } from 'react-native'

const ThemeContext = createContext<{ name: SchemeName; colors: ColorScheme }>({
  name: 'light',
  colors: schemes.light,
})

export function ThemeProvider({ children, scheme }: { children: ReactNode; scheme?: SchemeName }) {
  const system = useColorScheme()
  const name = scheme ?? (system === 'dark' ? 'dark' : 'light')
  return <ThemeContext value={{ name, colors: schemes[name] }}>{children}</ThemeContext>
}

export function useTheme() {
  return use(ThemeContext)
}
