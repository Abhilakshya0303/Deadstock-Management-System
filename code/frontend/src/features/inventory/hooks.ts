import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../context/AuthContext'
import type { NewInventoryItem } from '../../types/inventory'
import {
  createInventoryItem,
  deleteInventoryItem,
  listAgingInventory,
  listDeadstockInventory,
  listInventory,
  updateInventoryItem,
  type InventoryQueryParams,
} from './api'

export const inventoryKeys = {
  all: ['inventory'] as const,
  list: (params?: InventoryQueryParams) => ['inventory', 'list', params] as const,
  aging: ['inventory', 'aging'] as const,
  deadstock: ['inventory', 'deadstock'] as const,
}

export function useInventory(params?: InventoryQueryParams) {
  const { token } = useAuth()
  return useQuery({
    queryKey: inventoryKeys.list(params),
    queryFn: () => listInventory(token!, params),
    enabled: Boolean(token),
  })
}

export function useAgingInventory() {
  const { token } = useAuth()
  return useQuery({
    queryKey: inventoryKeys.aging,
    queryFn: () => listAgingInventory(token!),
    enabled: Boolean(token),
  })
}

export function useDeadstockInventory() {
  const { token } = useAuth()
  return useQuery({
    queryKey: inventoryKeys.deadstock,
    queryFn: () => listDeadstockInventory(token!),
    enabled: Boolean(token),
  })
}

function useInvalidateInventory() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: inventoryKeys.all })
    queryClient.invalidateQueries({ queryKey: ['eligible-inventory'] })
    queryClient.invalidateQueries({ queryKey: ['vendor-listings'] })
  }
}

export function useCreateInventoryItem() {
  const { token } = useAuth()
  const invalidate = useInvalidateInventory()
  return useMutation({
    mutationFn: (input: NewInventoryItem) => createInventoryItem(token!, input),
    onSuccess: invalidate,
  })
}

export function useUpdateInventoryItem() {
  const { token } = useAuth()
  const invalidate = useInvalidateInventory()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<NewInventoryItem> }) =>
      updateInventoryItem(token!, id, input),
    onSuccess: invalidate,
  })
}

export function useDeleteInventoryItem() {
  const { token } = useAuth()
  const invalidate = useInvalidateInventory()
  return useMutation({
    mutationFn: (id: string) => deleteInventoryItem(token!, id),
    onSuccess: invalidate,
  })
}
