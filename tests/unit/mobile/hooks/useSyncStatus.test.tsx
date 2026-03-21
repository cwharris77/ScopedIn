import { render, act, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';

// Mocks must be declared before imports that use them
jest.mock('@/contexts/AuthContext', () => ({
  useAuth: jest.fn(),
}));

jest.mock('@/hooks/useNetworkState', () => ({
  useNetworkState: jest.fn(),
}));

jest.mock('@/services/sync/service', () => ({
  syncTasks: jest.fn(),
  bootstrapLocalDb: jest.fn(),
}));

import { useAuth } from '@/contexts/AuthContext';
import { useNetworkState } from '@/hooks/useNetworkState';
import { syncTasks, bootstrapLocalDb } from '@/services/sync/service';
import { useSyncStatus } from '@/hooks/useSyncStatus';

const mockUseAuth = useAuth as jest.Mock;
const mockUseNetworkState = useNetworkState as jest.Mock;
const mockSyncTasks = syncTasks as jest.Mock;
const mockBootstrapLocalDb = bootstrapLocalDb as jest.Mock;

const SESSION = { user: { id: 'user-1' } };

// Drains all pending promises/microtasks so async state updates land before assertions
const flushPromises = () => new Promise<void>(process.nextTick);

const resultRef: { current: ReturnType<typeof useSyncStatus> | null } = { current: null };

function ResultKeeper({ result }: { result: ReturnType<typeof useSyncStatus> }) {
  resultRef.current = result;
  return null;
}

function SyncStatusTestHost() {
  const r = useSyncStatus();
  return (
    <>
      {r.SyncManager}
      <ResultKeeper result={r} />
    </>
  );
}

function renderSyncStatus() {
  return render(<SyncStatusTestHost />);
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  mockUseAuth.mockReturnValue({ session: SESSION });
  mockUseNetworkState.mockReturnValue({ isConnected: true });
  mockSyncTasks.mockResolvedValue(undefined);
  mockBootstrapLocalDb.mockResolvedValue(undefined);
  resultRef.current = null;
});

afterEach(() => {
  jest.useRealTimers();
});

describe('useSyncStatus — first-load bootstrap', () => {
  it('calls bootstrapLocalDb then syncTasks when session and network are available', async () => {
    const { unmount } = renderSyncStatus();
    await act(async () => {});
    expect(mockBootstrapLocalDb).toHaveBeenCalledWith(SESSION.user.id);
    expect(mockSyncTasks).toHaveBeenCalledWith(SESSION.user.id);
    unmount();
  });

  it('does not bootstrap when session is missing', async () => {
    mockUseAuth.mockReturnValue({ session: null });
    renderSyncStatus();
    await act(async () => {});
    expect(mockBootstrapLocalDb).not.toHaveBeenCalled();
    expect(mockSyncTasks).not.toHaveBeenCalled();
  });

  it('does not bootstrap when offline', async () => {
    mockUseNetworkState.mockReturnValue({ isConnected: false });
    renderSyncStatus();
    await act(async () => {});
    expect(mockBootstrapLocalDb).not.toHaveBeenCalled();
  });

  it('sets syncError when bootstrapLocalDb rejects', async () => {
    mockBootstrapLocalDb.mockRejectedValue(new Error('Bootstrap fetch failed: network error'));
    renderSyncStatus();
    await act(async () => {
      await flushPromises();
    });
    expect(resultRef.current?.syncError).toBe('Bootstrap fetch failed: network error');
    expect(mockSyncTasks).not.toHaveBeenCalled();
  });

  it('sets syncError when syncTasks rejects', async () => {
    mockSyncTasks.mockRejectedValue(new Error('Push failed: constraint violation'));
    renderSyncStatus();
    await act(async () => {
      await flushPromises();
    });
    expect(resultRef.current?.syncError).toBe('Push failed: constraint violation');
  });
});

describe('useSyncStatus — reconnect sync', () => {
  it('triggers bootstrapAndSync when isConnected goes false→true', async () => {
    mockUseNetworkState.mockReturnValue({ isConnected: false });
    const { rerender } = renderSyncStatus();
    await act(async () => {});
    expect(mockBootstrapLocalDb).not.toHaveBeenCalled();

    mockUseNetworkState.mockReturnValue({ isConnected: true });
    rerender(<SyncStatusTestHost />);
    await act(async () => {});
    expect(mockBootstrapLocalDb).toHaveBeenCalled();
    expect(mockSyncTasks).toHaveBeenCalled();
  });

  it('triggers bootstrapAndSync when isConnected goes null→true (cold start)', async () => {
    mockUseNetworkState.mockReturnValue({ isConnected: null });
    const { rerender } = renderSyncStatus();
    await act(async () => {});
    expect(mockBootstrapLocalDb).not.toHaveBeenCalled();

    mockUseNetworkState.mockReturnValue({ isConnected: true });
    rerender(<SyncStatusTestHost />);
    await act(async () => {});
    expect(mockBootstrapLocalDb).toHaveBeenCalled();
    expect(mockSyncTasks).toHaveBeenCalled();
  });

  it('does not re-sync when isConnected stays true', async () => {
    const { rerender } = renderSyncStatus();
    await act(async () => {});
    const firstCallCount = mockBootstrapLocalDb.mock.calls.length;

    mockUseNetworkState.mockReturnValue({ isConnected: true });
    rerender(<SyncStatusTestHost />);
    await act(async () => {});
    expect(mockBootstrapLocalDb.mock.calls.length).toBe(firstCallCount);
  });
});

describe('useSyncStatus — foreground sync', () => {
  it('calls sync when AppState changes to active', async () => {
    let appStateHandler: ((state: string) => void) | null = null;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((event, handler) => {
      if (event === 'change') appStateHandler = handler as (state: string) => void;
      return { remove: jest.fn() };
    });

    renderSyncStatus();
    await act(async () => {});
    mockSyncTasks.mockClear();

    await act(async () => {
      appStateHandler?.('active');
    });
    expect(mockSyncTasks).toHaveBeenCalledWith(SESSION.user.id);
  });

  it('does not call sync for non-active AppState events', async () => {
    let appStateHandler: ((state: string) => void) | null = null;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((event, handler) => {
      if (event === 'change') appStateHandler = handler as (state: string) => void;
      return { remove: jest.fn() };
    });

    renderSyncStatus();
    await act(async () => {});
    mockSyncTasks.mockClear();

    await act(async () => {
      appStateHandler?.('background');
    });
    expect(mockSyncTasks).not.toHaveBeenCalled();
  });
});

describe('useSyncStatus — 30s interval', () => {
  it('calls sync every 30 seconds while online', async () => {
    renderSyncStatus();
    await act(async () => {});
    mockSyncTasks.mockClear();

    await act(async () => {
      jest.advanceTimersByTime(30_000);
    });
    expect(mockSyncTasks).toHaveBeenCalledTimes(1);

    await act(async () => {
      jest.advanceTimersByTime(30_000);
    });
    expect(mockSyncTasks).toHaveBeenCalledTimes(2);
  });

  it('does not start interval when offline', async () => {
    mockUseNetworkState.mockReturnValue({ isConnected: false });
    renderSyncStatus();
    await act(async () => {});

    await act(async () => {
      jest.advanceTimersByTime(90_000);
    });
    expect(mockSyncTasks).not.toHaveBeenCalled();
  });
});

describe('useSyncStatus — non-reentrancy guard', () => {
  it('does not run concurrent syncs', async () => {
    let resolveSync!: () => void;
    mockSyncTasks.mockImplementation(
      () => new Promise<void>((resolve) => { resolveSync = resolve; })
    );

    let appStateHandler: ((state: string) => void) | null = null;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((event, handler) => {
      if (event === 'change') appStateHandler = handler as (state: string) => void;
      return { remove: jest.fn() };
    });

    renderSyncStatus();
    await act(async () => {});
    expect(mockSyncTasks).toHaveBeenCalledTimes(1);

    act(() => {
      appStateHandler?.('active');
    });
    expect(mockSyncTasks).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveSync();
    });
  });
});

describe('useSyncStatus — return values', () => {
  it('exposes syncing=true while sync is running', async () => {
    let resolveSync!: () => void;
    mockSyncTasks.mockImplementation(
      () => new Promise<void>((resolve) => { resolveSync = resolve; })
    );

    renderSyncStatus();
    await act(async () => {});
    expect(resultRef.current?.syncing).toBe(true);

    await act(async () => {
      resolveSync();
    });
    expect(resultRef.current?.syncing).toBe(false);
  });

  it('sets lastSyncedAt after successful sync', async () => {
    renderSyncStatus();
    await act(async () => {});
    expect(resultRef.current?.lastSyncedAt).toBeInstanceOf(Date);
  });

  it('starts with syncError null', () => {
    renderSyncStatus();
    expect(resultRef.current?.syncError).toBeNull();
  });
});
