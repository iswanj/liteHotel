import {
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type Ref,
} from 'react'
import {
  Keyboard,
  ScrollView,
  ScrollViewContent,
  TapGestureRecognizer,
  Text,
  TextInput,
  View,
  useColorScheme,
  type TextInputRef,
} from 'nitro-ui-renderer'

const INPUT_HEIGHT = 44
const DROPDOWN_MAX_HEIGHT = 280
const DISMISS_OVERLAY_HEIGHT = 4000

export type AutocompleteSuggestion = {
  id: string
  label: string
  subtitle?: string
}

export type AutocompleteInputHandle = {
  clear: () => void
  setText: (text: string) => void
  focus: () => void
  blur: () => void
}

export type AutocompleteInputProps = {
  placeholder?: string
  suggestions: readonly AutocompleteSuggestion[]
  isLoading?: boolean
  error?: string | null
  emptyMessage?: string
  minQueryLength?: number
  defaultValue?: string
  onQueryChange: (query: string) => void
  onSelect: (suggestion: AutocompleteSuggestion) => void
  onClear?: () => void
  onDismiss?: () => void
  ref?: Ref<AutocompleteInputHandle>
}

function SuggestionRow({
  suggestion,
  highlighted,
  onSelect,
  titleColor,
  subtitleColor,
  highlightBackground,
}: {
  suggestion: AutocompleteSuggestion
  highlighted: boolean
  onSelect: (suggestion: AutocompleteSuggestion) => void
  titleColor: number
  subtitleColor: number
  highlightBackground: number
}) {
  const tap = useMemo(() => {
    const recognizer = new TapGestureRecognizer()
    recognizer.onTap = () => {
      onSelect(suggestion)
    }
    return recognizer
  }, [onSelect, suggestion])

  return (
    <View
      layout={{ paddingVertical: 10, paddingHorizontal: 12, gap: 2 }}
      style={{ background: highlighted ? highlightBackground : undefined }}
      gestureRecognizers={[tap]}
    >
      <Text
        fontSize={16}
        color={titleColor}
        numberOfLines={1}
        iosRenderer="core-text"
      >
        {suggestion.label}
      </Text>
      {suggestion.subtitle !== undefined && suggestion.subtitle.length > 0 ? (
        <Text
          fontSize={13}
          color={subtitleColor}
          numberOfLines={1}
          iosRenderer="core-text"
        >
          {suggestion.subtitle}
        </Text>
      ) : null}
    </View>
  )
}

export function AutocompleteInput({
  placeholder = 'Search',
  suggestions,
  isLoading = false,
  error = null,
  emptyMessage = 'No places found',
  minQueryLength = 2,
  defaultValue = '',
  onQueryChange,
  onSelect,
  onClear,
  onDismiss,
  ref,
}: AutocompleteInputProps) {
  const colorScheme = useColorScheme()
  const inputRef = useRef<TextInputRef>(null)
  const [query, setQuery] = useState(defaultValue)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)

  const titleColor = colorScheme === 'dark' ? 0xffffffff : 0x111111ff
  const subtitleColor = colorScheme === 'dark' ? 0xb0b0b5ff : 0x666666ff
  const fieldBackground = colorScheme === 'dark' ? 0x2c2c2eff : 0xf2f2f7ff
  const dropdownBackground = colorScheme === 'dark' ? 0x1c1c1eff : 0xffffffff
  const borderColor = colorScheme === 'dark' ? 0x3a3a3cff : 0xd1d1d6ff
  const highlightBackground = colorScheme === 'dark' ? 0x3a3a3cff : 0xe5e5eaff
  const errorColor = 0xff3b30ff

  const trimmedQuery = query.trim()
  const canShowDropdown = dropdownOpen && trimmedQuery.length >= minQueryLength
  const showClear = query.length > 0

  const applyText = useCallback((text: string) => {
    const input = inputRef.current
    if (input !== null) {
      input.setText(text)
    }
    setQuery(text)
  }, [])

  const closeDropdown = useCallback(() => {
    setDropdownOpen(false)
    setHighlightedIndex(-1)
  }, [])

  const dismiss = useCallback(() => {
    closeDropdown()
    inputRef.current?.blur()
    void Keyboard.dismiss()
    onDismiss?.()
  }, [closeDropdown, onDismiss])

  const clear = useCallback(() => {
    applyText('')
    onQueryChange('')
    closeDropdown()
    onClear?.()
  }, [applyText, closeDropdown, onClear, onQueryChange])

  useImperativeHandle(ref, () => ({
    clear,
    setText: (text: string) => {
      applyText(text)
      closeDropdown()
    },
    focus: () => {
      inputRef.current?.focus()
    },
    blur: () => {
      inputRef.current?.blur()
    },
  }), [applyText, clear, closeDropdown])

  const handleQueryChange = useCallback((text: string) => {
    setQuery(text)
    setDropdownOpen(text.trim().length >= minQueryLength)
    setHighlightedIndex(-1)
    onQueryChange(text)
  }, [minQueryLength, onQueryChange])

  const handleSelect = useCallback((suggestion: AutocompleteSuggestion) => {
    applyText(suggestion.label)
    closeDropdown()
    inputRef.current?.blur()
    void Keyboard.dismiss()
    onSelect(suggestion)
  }, [applyText, closeDropdown, onSelect])

  const clearTap = useMemo(() => {
    const recognizer = new TapGestureRecognizer()
    recognizer.onTap = () => {
      clear()
    }
    return recognizer
  }, [clear])

  const dismissTap = useMemo(() => {
    const recognizer = new TapGestureRecognizer()
    recognizer.onTap = () => {
      dismiss()
    }
    return recognizer
  }, [dismiss])

  const openOnFocusTap = useMemo(() => {
    const recognizer = new TapGestureRecognizer()
    recognizer.onTap = () => {
      if (query.trim().length >= minQueryLength) {
        setDropdownOpen(true)
      }
    }
    return recognizer
  }, [minQueryLength, query])

  let dropdownBody = null
  if (canShowDropdown) {
    if (isLoading) {
      dropdownBody = (
        <View layout={{ paddingVertical: 14, paddingHorizontal: 12 }}>
          <Text fontSize={15} color={subtitleColor} numberOfLines={1} iosRenderer="core-text">
            Searching…
          </Text>
        </View>
      )
    } else if (error !== null && error.length > 0) {
      dropdownBody = (
        <View layout={{ paddingVertical: 14, paddingHorizontal: 12 }}>
          <Text fontSize={15} color={errorColor} iosRenderer="label">
            {error}
          </Text>
        </View>
      )
    } else if (suggestions.length === 0) {
      dropdownBody = (
        <View layout={{ paddingVertical: 14, paddingHorizontal: 12 }}>
          <Text fontSize={15} color={subtitleColor} numberOfLines={1} iosRenderer="core-text">
            {emptyMessage}
          </Text>
        </View>
      )
    } else {
      dropdownBody = (
        <ScrollView layout={{ flex: 0, maxHeight: DROPDOWN_MAX_HEIGHT }}>
          <ScrollViewContent>
            {suggestions.map((suggestion, index) => (
              <SuggestionRow
                key={suggestion.id}
                suggestion={suggestion}
                highlighted={index === highlightedIndex}
                onSelect={handleSelect}
                titleColor={titleColor}
                subtitleColor={subtitleColor}
                highlightBackground={highlightBackground}
              />
            ))}
          </ScrollViewContent>
        </ScrollView>
      )
    }
  }

  return (
    <View layout={{ overflow: 'visible' }}>
      <View
        layout={{
          flexDirection: 'row',
          alignItems: 'center',
          height: INPUT_HEIGHT,
          paddingHorizontal: 12,
          gap: 8,
          borderWidth: 1,
        }}
        style={{
          background: fieldBackground,
          borderColor: borderColor,
          cornerRadius: 12,
        }}
        gestureRecognizers={[openOnFocusTap]}
      >
        <TextInput
          ref={inputRef}
          defaultValue={defaultValue}
          placeholder={placeholder}
          layout={{ flex: 1, height: INPUT_HEIGHT }}
          onTextChanged={(change) => {
            handleQueryChange(change.text)
          }}
        />
        {isLoading ? (
          <Text fontSize={13} color={subtitleColor} numberOfLines={1} iosRenderer="core-text">
            …
          </Text>
        ) : null}
        {showClear ? (
          <View
            layout={{ width: 28, height: 28, justifyContent: 'center', alignItems: 'center' }}
            gestureRecognizers={[clearTap]}
          >
            <Text fontSize={18} color={subtitleColor} numberOfLines={1} iosRenderer="core-text">
              ×
            </Text>
          </View>
        ) : null}
      </View>
      {canShowDropdown ? (
        <>
          <View
            layout={{
              position: 'absolute',
              top: INPUT_HEIGHT,
              left: 0,
              right: 0,
              height: DISMISS_OVERLAY_HEIGHT,
            }}
            gestureRecognizers={[dismissTap]}
          />
          <View
            layout={{
              position: 'absolute',
              top: INPUT_HEIGHT + 6,
              left: 0,
              right: 0,
              maxHeight: DROPDOWN_MAX_HEIGHT,
              borderWidth: 1,
              overflow: 'hidden',
            }}
            style={{
              background: dropdownBackground,
              borderColor: borderColor,
              cornerRadius: 12,
              boxShadow: [{ offsetX: 0, offsetY: 4, blurRadius: 12, color: 0x00000033 }],
            }}
          >
            {dropdownBody}
          </View>
        </>
      ) : null}
    </View>
  )
}
