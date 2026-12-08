import { SyncError, type CommitResult, type RemoteSnapshot, type SyncAdapter } from '@recip/shared';

/**
 * "Erstmal nur auf diesem Gerät": no remote. The controller never runs the
 * engine with it (state 'disabled'); calls that need a remote fail clearly.
 */
export class LocalOnlySyncAdapter implements SyncAdapter {
  readonly id = 'local-only';

  async fetchSnapshot(): Promise<RemoteSnapshot | 'unchanged'> {
    return 'unchanged';
  }

  async readText(): Promise<string> {
    throw new SyncError('not-found', 'sync disabled');
  }

  async readBinary(): Promise<Uint8Array> {
    throw new SyncError('not-found', 'sync disabled');
  }

  async commit(): Promise<CommitResult> {
    throw new SyncError('not-found', 'sync disabled');
  }
}

export function isLocalOnly(adapter: SyncAdapter): boolean {
  return adapter.id === 'local-only';
}
