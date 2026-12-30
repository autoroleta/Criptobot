import { experiment, type NeuralMessage } from './neuralRouletteExperiment';
import type { NeuralRound } from './neuralRouletteData';

self.onmessage = (event: MessageEvent<NeuralRound[]>) => {
  const send = (m: NeuralMessage) => self.postMessage(m);
  try { send({ result: experiment(event.data, epoch => send({ epoch })) }); }
  catch { send({ error: 'Não foi possível concluir o teste com esta amostra.' }); }
};
