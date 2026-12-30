import { assertEquals } from 'jsr:@std/assert';
import { isTransientSettlementError } from './settlementRetry.ts';
Deno.test('retries statement timeout', () => {
  assertEquals(isTransientSettlementError({ code: '57014', message: 'x' }), true);
  assertEquals(isTransientSettlementError({ message: 'canceling statement due to statement timeout' }), true);
});
Deno.test('does not retry business errors or success', () => {
  assertEquals(isTransientSettlementError(null), false);
  assertEquals(isTransientSettlementError({ message: 'lock_not_recoverable' }), false);
  assertEquals(isTransientSettlementError({ code: '42501', message: 'permission denied' }), false);
});
