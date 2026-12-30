// The queue starts at 500 spins per table. The first context window is
// needed to predict the next spin, so it cannot also count as examples.
export const MIN_NEURAL_ROUNDS = 500;
export const hasNeuralSample = (rounds: number, examples: number, window: number) =>
  rounds >= MIN_NEURAL_ROUNDS && examples >= MIN_NEURAL_ROUNDS - window;
