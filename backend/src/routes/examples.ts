import { Router } from 'express'
import { listExamples, getExampleTrace } from '../data/examples'

export const examplesRouter = Router()

examplesRouter.get('/', (_req, res) => {
  res.json(listExamples())
})

examplesRouter.get('/:id/trace', (req, res) => {
  const trace = getExampleTrace(req.params.id)
  if (!trace) {
    res.status(404).json({ error: 'Example trace not found' })
    return
  }

  res.json(trace)
})


