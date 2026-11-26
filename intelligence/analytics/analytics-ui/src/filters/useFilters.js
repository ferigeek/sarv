import { useContext } from 'react'

import { FilterContext } from './FilterContext'

export function useFilters() {
  const value = useContext(FilterContext)
  if (value === null) {
    throw new Error('useFilters must be used inside FilterProvider')
  }
  return value
}
