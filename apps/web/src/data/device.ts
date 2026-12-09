import { HybridClock, uuid } from '@recip/shared';
import { getLocal, setLocal } from './kv';

let deviceId: string | undefined;
let clock: HybridClock | undefined;

/** Loads device id and clock. Must be awaited once at app start (and in tests). */
export async function initDevice(): Promise<void> {
  deviceId = await getLocal('deviceId');
  if (!deviceId) {
    deviceId = uuid();
    await setLocal('deviceId', deviceId);
  }
  clock = new HybridClock((await getLocal('clock')) ?? 0);
}

export function getDeviceId(): string {
  if (!deviceId) throw new Error('initDevice() not called');
  return deviceId;
}

export function getClock(): HybridClock {
  if (!clock) throw new Error('initDevice() not called');
  return clock;
}

/** Next timestamp; persisted lazily. */
export function nowStamp(): string {
  const ts = getClock().now();
  void setLocal('clock', getClock().lastMillis);
  return ts;
}
