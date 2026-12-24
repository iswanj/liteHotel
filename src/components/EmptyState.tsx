import { useMemo } from 'react'
import {
  TapGestureRecognizer,
  Text,
  View,
  useColorScheme,
} from 'nitro-ui-renderer'

export type EmptyStateProps = {
  title: string
  message?: string
  actionLabel?: string
  onAction?: () => void
}

export function EmptyState({ title, message, actionLabel, onAction }: EmptyStateProps) {
  const colorScheme = useColorScheme()
  const titleColor = colorScheme === 'dark' ? 0xffffffff : 0x111111ff
  const bodyColor = colorScheme === 'dark' ? 0xb0b0b5ff : 0x666666ff
  const actionColor = colorScheme === 'dark' ? 0x64d2ffff : 0x007affff

  const actionTap = useMemo(() => {
    if (onAction === undefined) {
      return undefined
    }
    const recognizer = new TapGestureRecognizer()
    recognizer.onTap = () => {
      onAction()
    }
    return recognizer
  }, [onAction])

  return (
    <View
      layout={{
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 24,
        paddingVertical: 32,
        gap: 8,
      }}
    >
      <Text
        fontSize={20}
        fontWeight="semibold"
        color={titleColor}
        textAlign="center"
        numberOfLines={2}
        iosRenderer="label"
      >
        {title}
      </Text>
      {message !== undefined && message.length > 0 ? (
        <Text fontSize={15} color={bodyColor} textAlign="center" iosRenderer="label">
          {message}
        </Text>
      ) : null}
      {actionLabel !== undefined && actionTap !== undefined ? (
        <View
          layout={{ marginTop: 8, paddingVertical: 10, paddingHorizontal: 16 }}
          gestureRecognizers={[actionTap]}
        >
          <Text
            fontSize={16}
            fontWeight="medium"
            color={actionColor}
            numberOfLines={1}
            iosRenderer="core-text"
          >
            {actionLabel}
          </Text>
        </View>
      ) : null}
    </View>
  )
}
