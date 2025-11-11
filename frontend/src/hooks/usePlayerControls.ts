import { useAtom } from 'jotai'
import { useEffect, useRef } from 'react'
import { playerAtom, currentStepIndexAtom, traceAtom } from '../state/atoms'

const SPEED_TO_INTERVAL: Record<number, number> = {
  0.5: 1200,
  1: 800,
  1.5: 550,
  2: 400,
}

export function usePlayerControls() {
  const [playerState, setPlayerState] = useAtom(playerAtom)
  const [currentStep, setCurrentStep] = useAtom(currentStepIndexAtom)
  const [trace] = useAtom(traceAtom)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    if (!playerState.isPlaying || !trace) {
      if (timerRef.current) {
        window.clearInterval(timerRef.current)
        timerRef.current = null
      }
      return
    }

    const interval = SPEED_TO_INTERVAL[playerState.speed] ?? SPEED_TO_INTERVAL[1]
    timerRef.current = window.setInterval(() => {
      setCurrentStep((prev) => {
        if (!trace?.steps?.length) return prev
        const next = Math.min(trace.steps.length - 1, prev + 1)
        if (next === trace.steps.length - 1) {
          setPlayerState((state) => ({ ...state, isPlaying: false }))
        }
        return next
      })
    }, interval)

    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current)
        timerRef.current = null
      }
    }
  }, [playerState.isPlaying, playerState.speed, trace, setCurrentStep, setPlayerState])

  const play = () =>
    setPlayerState((prev) => ({
      ...prev,
      isPlaying: true,
      lastUpdated: Date.now(),
    }))

  const pause = () =>
    setPlayerState((prev) => ({
      ...prev,
      isPlaying: false,
      lastUpdated: Date.now(),
    }))

  const stepForward = () => {
    pause()
    setCurrentStep((prev) => Math.min((trace?.steps.length ?? 1) - 1, prev + 1))
  }

  const stepBackward = () => {
    pause()
    setCurrentStep((prev) => Math.max(0, prev - 1))
  }

  const setSpeed = (speed: number) =>
    setPlayerState((prev) => ({
      ...prev,
      speed,
      lastUpdated: Date.now(),
    }))

  const reset = () => {
    pause()
    setCurrentStep(0)
  }

  return {
    playerState,
    currentStep,
    play,
    pause,
    stepForward,
    stepBackward,
    setSpeed,
    reset,
    hasTrace: Boolean(trace?.steps?.length),
    totalSteps: trace?.steps?.length ?? 0,
  }
}


