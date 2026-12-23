export const isTerminalAttempt = (status: string) =>
  status === 'submitted' || status === 'auto_submitted';
