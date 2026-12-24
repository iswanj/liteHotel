import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useMemo } from 'react'
import { Platform } from 'nitro-ui-core'
import { isLiquidGlassSupported, LiquidGlassView } from 'nitro-ui-glass'
import { Linking } from 'nitro-links'
import { createBottomTabNavigator, NavigationContainer } from 'nitro-ui-navigation'
import { Image, TapGestureRecognizer, Text, useColorScheme, View } from 'nitro-ui-renderer'
import {
  QUERY_GC_TIME_MS,
  QUERY_RETRY_COUNT,
  QUERY_RETRY_DELAY_MS,
  QUERY_STALE_TIME_MS,
} from './constants/api'
import exploreIcon from './assets/icons/explore.svg'
import homeIcon from './assets/icons/home.svg'
import logo from './assets/logo.svg'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: QUERY_STALE_TIME_MS,
      gcTime: QUERY_GC_TIME_MS,
      retry: QUERY_RETRY_COUNT,
      retryDelay: QUERY_RETRY_DELAY_MS,
    },
  },
})

const Tab = createBottomTabNavigator()
// Android and iOS before 26 have no glass, so buttons get a plain background there.
const buttonBackground = isLiquidGlassSupported ? undefined : 'rgba(120, 120, 128, 0.16)'

function HomeScreen() {
  const colorScheme = useColorScheme()
  return (
    <View layout={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <Image image={logo} layout={{ width: 176, height: 80, marginBottom: 16 }} />
      <Text fontSize={28} color={colorScheme === 'dark' ? 'white' : 'black'} numberOfLines={1} iosRenderer="core-text">NitroUI</Text>
      <Text color={0x666666ff} layout={{ marginTop: 8 }} numberOfLines={1} iosRenderer="core-text">Edit src/App.tsx to get started.</Text>
    </View>
  )
}

function ExploreScreen() {
  const colorScheme = useColorScheme()
  const openDocs = useMemo(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = () => {
      Linking.openURL('https://nitro-ui.com').catch(console.error)
    }
    return [gesture]
  }, [])
  return (
    <View layout={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <Text color={0x666666ff} numberOfLines={1} iosRenderer="core-text">Add screens in src/App.tsx.</Text>
      <LiquidGlassView
        interactive
        style={{ cornerRadius: 22, background: buttonBackground }}
        layout={{ marginTop: 16, paddingVertical: 12, paddingHorizontal: 20 }}
        gestureRecognizers={openDocs}
      >
        <Text color={colorScheme === 'dark' ? 'white' : 'black'} numberOfLines={1} iosRenderer="core-text">Read the docs</Text>
      </LiquidGlassView>
    </View>
  )
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <NavigationContainer>
        <Tab.Navigator>
          <Tab.Screen name="Home" component={HomeScreen} options={{ tabBarIcon: Platform.select({ ios: { sfSymbol: 'house' }, android: homeIcon }) }} />
          <Tab.Screen name="Explore" component={ExploreScreen} options={{ tabBarIcon: Platform.select({ ios: { sfSymbol: 'safari' }, android: exploreIcon }) }} />
        </Tab.Navigator>
      </NavigationContainer>
    </QueryClientProvider>
  )
}
