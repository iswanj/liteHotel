import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  List,
  ListDataSource,
  Text,
  View,
  type EdgeInsets,
  type ListRenderers,
  type ScrollEvent,
} from 'nitro-ui-renderer'

const DEFAULT_END_REACHED_THRESHOLD = 8
const FOOTER_KEY = 'virtual-list-footer'

type VirtualListRows<T> = {
  row: T
  footer: { fetching: boolean }
}

export type VirtualListProps<T> = {
  data: readonly T[]
  keyExtractor: (item: T, index: number) => string
  renderItem: (info: { item: T; index: number }) => ReactNode
  isItemEqual?: (previous: T, next: T) => boolean
  onEndReached?: () => void
  isFetchingNextPage?: boolean
  hasNextPage?: boolean
  /** How many rows from the end a bound cell may be before the next page is requested. */
  endReachedThreshold?: number
  estimatedItemSize?: number
  contentPadding?: Partial<EdgeInsets>
  emptyComponent?: ReactNode
  footerComponent?: ReactNode
  onScroll?: (event: ScrollEvent) => void
  layout?: { flex?: number }
}

function defaultFooter() {
  return (
    <View layout={{ paddingVertical: 16, alignItems: 'center' }}>
      <Text fontSize={14} color={0x666666ff} numberOfLines={1} iosRenderer="core-text">
        Loading more…
      </Text>
    </View>
  )
}

export function VirtualList<T>({
  data,
  keyExtractor,
  renderItem,
  isItemEqual,
  onEndReached,
  isFetchingNextPage = false,
  hasNextPage = false,
  endReachedThreshold = DEFAULT_END_REACHED_THRESHOLD,
  estimatedItemSize = 96,
  contentPadding,
  emptyComponent,
  footerComponent,
  onScroll,
  layout,
}: VirtualListProps<T>) {
  const isItemEqualRef = useRef(isItemEqual)
  isItemEqualRef.current = isItemEqual

  const [dataSource] = useState(() => {
    return new ListDataSource<VirtualListRows<T>>({
      isContentEqualByType: {
        row: (before, after) => {
          const compare = isItemEqualRef.current
          if (compare !== undefined) {
            return compare(before.data, after.data)
          }
          return before.data === after.data
        },
        footer: (before, after) => before.data.fetching === after.data.fetching,
      },
    })
  })

  const renderItemRef = useRef(renderItem)
  renderItemRef.current = renderItem

  const footerRef = useRef(footerComponent)
  footerRef.current = footerComponent

  const paginationRef = useRef({
    dataLength: data.length,
    endReachedThreshold,
    hasNextPage,
    isFetchingNextPage,
    onEndReached,
    requestedForLength: -1,
  })
  paginationRef.current.dataLength = data.length
  paginationRef.current.endReachedThreshold = endReachedThreshold
  paginationRef.current.hasNextPage = hasNextPage
  paginationRef.current.isFetchingNextPage = isFetchingNextPage
  paginationRef.current.onEndReached = onEndReached

  const wasFetchingNextPageRef = useRef(isFetchingNextPage)
  const previousDataLengthRef = useRef(data.length)
  if (previousDataLengthRef.current !== data.length) {
    previousDataLengthRef.current = data.length
    paginationRef.current.requestedForLength = -1
  }
  if (wasFetchingNextPageRef.current && isFetchingNextPage === false) {
    paginationRef.current.requestedForLength = -1
  }
  wasFetchingNextPageRef.current = isFetchingNextPage

  useLayoutEffect(() => {
    const items: Array<
      | { type: 'row'; key: string; data: T }
      | { type: 'footer'; key: string; data: { fetching: boolean } }
    > = data.map((item, index) => ({
      type: 'row' as const,
      key: keyExtractor(item, index),
      data: item,
    }))
    if (isFetchingNextPage && data.length > 0) {
      items.push({
        type: 'footer',
        key: FOOTER_KEY,
        data: { fetching: true },
      })
    }
    dataSource.replaceData(items)
  }, [data, dataSource, isFetchingNextPage, keyExtractor])

  const renderers = useMemo<ListRenderers<VirtualListRows<T>>>(() => {
    function requestNextPage(index: number) {
      const pagination = paginationRef.current
      if (
        pagination.onEndReached === undefined ||
        pagination.hasNextPage === false ||
        pagination.isFetchingNextPage ||
        pagination.dataLength === 0
      ) {
        return
      }
      const triggerIndex = Math.max(0, pagination.dataLength - pagination.endReachedThreshold)
      if (index < triggerIndex) {
        return
      }
      if (pagination.requestedForLength === pagination.dataLength) {
        return
      }
      pagination.requestedForLength = pagination.dataLength
      pagination.onEndReached()
    }

    return {
      row: ({ item, index }) => {
        requestNextPage(index)
        return renderItemRef.current({ item: item.data, index })
      },
      footer: () => footerRef.current ?? defaultFooter(),
    }
  }, [])

  if (data.length === 0 && emptyComponent !== undefined && isFetchingNextPage === false) {
    return <>{emptyComponent}</>
  }

  return (
    <List
      dataSource={dataSource}
      renderers={renderers}
      estimatedItemSize={estimatedItemSize}
      contentPadding={contentPadding}
      onScroll={onScroll}
      layout={{ flex: 1, ...layout }}
    />
  )
}
