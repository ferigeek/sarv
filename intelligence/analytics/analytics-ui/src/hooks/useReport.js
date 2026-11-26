import { useEffect, useRef, useState } from 'react'

const INITIAL_STATE = {
  requestKey: null,
  status: 'idle',
  data: null,
  error: null,
}

export function useReport(requestFn, key) {
  const requestRef = useRef(requestFn)
  const keyString = JSON.stringify(key)
  const [state, setState] = useState(INITIAL_STATE)

  useEffect(() => {
    requestRef.current = requestFn
  })

  useEffect(() => {
    const controller = new AbortController()
    let cancelled = false

    requestRef
      .current(controller.signal)
      .then((data) => {
        if (cancelled) return
        setState({
          requestKey: keyString,
          status: 'success',
          data,
          error: null,
        })
      })
      .catch((error) => {
        if (cancelled || error.name === 'AbortError') return
        setState({
          requestKey: keyString,
          status: 'error',
          data: null,
          error,
        })
      })

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [keyString])

  const loading = state.requestKey !== keyString
  return {
    data: state.requestKey === keyString ? state.data : null,
    error: state.requestKey === keyString ? state.error : null,
    loading,
    status: loading ? 'loading' : state.status,
  }
}
