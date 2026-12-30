import { isConditionObservation, operationUpdatedAt, type AutomatoOperation } from './automatoOperations';

export type OperationHistoryItem =
  | { kind: 'operation'; id: string; operation: AutomatoOperation }
  | { kind: 'observations'; id: string; operations: AutomatoOperation[] };

/** Only an exact round reference on the same table can combine observations. Bets stay separate. */
export function groupConditionObservations(operations: AutomatoOperation[]): OperationHistoryItem[] {
  const items: OperationHistoryItem[] = [];
  const groups = new Map<string, Extract<OperationHistoryItem, { kind: 'observations' }>>();
  for (const operation of operations) {
    if (!isConditionObservation(operation)) {
      items.push({ kind: 'operation', id: operation.id, operation });
      continue;
    }
    const round = [...operation.events].reverse().find((event) => event.meta?.result_id);
    const id = JSON.stringify(['observations', operation.tableName, round?.meta?.result_id ?? operation.id]);
    const existing = groups.get(id);
    if (existing) existing.operations.push(operation);
    else {
      const group: Extract<OperationHistoryItem, { kind: 'observations' }> = { kind: 'observations', id, operations: [operation] };
      groups.set(id, group);
      items.push(group);
    }
  }
  // A group's position uses its most recent update, without changing any event timestamps.
  const updatedAt = (item: OperationHistoryItem) => item.kind === 'operation'
    ? Date.parse(operationUpdatedAt(item.operation))
    : Math.max(...item.operations.map((operation) => Date.parse(operationUpdatedAt(operation))));
  return items.sort((a, b) => updatedAt(b) - updatedAt(a));
}
