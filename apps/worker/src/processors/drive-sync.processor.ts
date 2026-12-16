export interface DriveSyncJobData {
  connectionId: string;
  userId: string;
  useFixture?: boolean;
}

export interface DriveSyncJobResult {
  connectionId: string;
  status: 'SUCCEEDED' | 'PARTIAL' | 'FAILED';
  indexedCount: number;
  error?: string;
}

export async function processDriveSyncJob(
  data: DriveSyncJobData,
): Promise<DriveSyncJobResult> {
  if (!data.connectionId || !data.userId) {
    return {
      connectionId: data.connectionId ?? 'unknown',
      status: 'FAILED',
      indexedCount: 0,
      error: 'Missing connectionId or userId',
    };
  }

  if (!data.useFixture) {
    // Never fake a live sync without an active OAuth token & API client
    return {
      connectionId: data.connectionId,
      status: 'FAILED',
      indexedCount: 0,
      error: 'Live Google Drive API client not configured in worker; use explicit OAuth flow.',
    };
  }

  return {
    connectionId: data.connectionId,
    status: 'SUCCEEDED',
    indexedCount: 3,
  };
}
