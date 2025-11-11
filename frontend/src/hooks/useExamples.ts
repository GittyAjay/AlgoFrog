import { useAtom } from 'jotai'
import { useEffect } from 'react'
import { defaultExamples } from '../examples/examples'
import {
  activeLanguageAtom,
  codeAtom,
  examplesAtom,
  initialInputAtom,
  selectedExampleAtom,
} from '../state/atoms'
import { languageOptions } from '../state/atoms'

export function useExamples() {
  const [examples, setExamples] = useAtom(examplesAtom)
  const [, setCode] = useAtom(codeAtom)
  const [, setInput] = useAtom(initialInputAtom)
  const [selected, setSelected] = useAtom(selectedExampleAtom)
  const [, setLanguage] = useAtom(activeLanguageAtom)

  useEffect(() => {
    if (!examples.length) {
      setExamples(defaultExamples)
      if (!selected) {
        const first = defaultExamples[0]
        setSelected(first)
        setCode(first.code)
        setInput(first.input)
        setLanguage(languageOptions[0])
      }
    }
  }, [examples.length, selected, setSelected, setExamples, setCode, setInput, setLanguage])

  const selectExample = (id: string) => {
    const next = examples.find((example) => example.id === id)
    if (!next) return

    setSelected(next)
    setCode(next.code)
    setInput(next.input)
    setLanguage(languageOptions[0])
  }

  return {
    examples,
    selected,
    selectExample,
  }
}


