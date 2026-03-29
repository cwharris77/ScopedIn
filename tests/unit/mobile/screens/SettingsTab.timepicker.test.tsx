/**
 * SettingsTab — morning time picker tests.
 *
 * Tests that the native DateTimePicker appears when the reminder-time row is
 * pressed, calls setMorningTime on selection, and hides on dismiss.
 */

// ── mocks (must be before imports) ──────────────────────────────────────────

jest.mock('@/components/CollapsibleExportPanel', () => ({
  CollapsibleExportPanel: () => null,
}));
jest.mock('@/components/SupportInAppModal', () => ({
  SupportInAppModal: () => null,
}));
jest.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ session: { user: { email: 'test@example.com' }, access_token: 'tok' }, signOut: jest.fn() }),
}));
jest.mock('@/hooks/useNotificationsEnabled', () => ({
  useNotificationsEnabled: jest.fn(),
}));
jest.mock('@shared/hooks/useProfile', () => ({
  useProfile: () => ({ tier: 'pro', loading: false }),
}));
jest.mock('@/lib/posthog', () => ({ posthog: { capture: jest.fn() } }));
jest.mock('@shared/constants/posthog', () => ({ POSTHOG_EVENTS: {} }));
jest.mock('@shared/constants/support', () => ({
  getSupportMailtoUrl: () => 'mailto:support@example.com',
  SUPPORT_EMAIL: 'support@example.com',
}));
jest.mock('@/lib/supabase-client', () => ({
  supabase: { functions: { invoke: jest.fn() }, auth: { signOut: jest.fn() } },
  getSupabaseUrl: () => 'https://example.supabase.co',
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('expo-linking', () => ({ openURL: jest.fn() }));
jest.mock('@/notifications/testNotifications', () => ({
  TEST_DELAY_SECONDS: 3,
  triggerDueDateTest: jest.fn(),
  triggerIdleTest: jest.fn(),
  triggerMorningTest: jest.fn(),
  triggerOverrunTest: jest.fn(),
}));
jest.mock('@/notifications/morningReminder', () => ({
  formatMorningTime: (h: number, m: number) => `${h}:${String(m).padStart(2, '0')} AM`,
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) =>
    require('react').createElement('View', { testID: 'safe-area' }, children),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

// Mock DateTimePicker — captures onChange so tests can invoke it
const mockOnChange = jest.fn();
jest.mock('@react-native-community/datetimepicker', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: (props: any) => {
      // store onChange so tests can trigger it
      mockOnChange.mockImplementation(props.onChange);
      return React.createElement('View', { testID: 'date-time-picker' });
    },
  };
});

// ── test setup ───────────────────────────────────────────────────────────────

import { render, screen, fireEvent, act } from '@testing-library/react-native';
import SettingsTab from '@/app/(tabs)/settings';
import { useNotificationsEnabled } from '@/hooks/useNotificationsEnabled';

const mockSetMorningTime = jest.fn();

function makeNotificationsHook(morningEnabled = true) {
  return {
    overrun: false,
    dueDate: false,
    idle: false,
    morning: morningEnabled,
    morningHour: 8,
    morningMinute: 30,
    setOverrun: jest.fn(),
    setDueDate: jest.fn(),
    setIdle: jest.fn(),
    setMorning: jest.fn(),
    setMorningTime: mockSetMorningTime,
    loading: false,
    permissionDenied: false,
  };
}

describe('SettingsTab — morning time picker', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useNotificationsEnabled as jest.Mock).mockReturnValue(makeNotificationsHook());
  });

  it('DateTimePicker is not visible by default', () => {
    render(<SettingsTab />);

    expect(screen.queryByTestId('date-time-picker')).toBeNull();
  });

  it('pressing the reminder-time row shows DateTimePicker', () => {
    render(<SettingsTab />);

    fireEvent.press(screen.getByRole('button', { name: /Reminder time/i }));

    expect(screen.getByTestId('date-time-picker')).toBeTruthy();
  });

  it('handleTimePickerChange with a date calls setMorningTime and hides picker', () => {
    render(<SettingsTab />);

    fireEvent.press(screen.getByRole('button', { name: /Reminder time/i }));

    // Simulate user picking 9:15
    const selectedDate = new Date(2000, 0, 1, 9, 15);
    act(() => { mockOnChange({}, selectedDate); });

    expect(mockSetMorningTime).toHaveBeenCalledWith(9, 15);
    expect(screen.queryByTestId('date-time-picker')).toBeNull();
  });

  it('handleTimePickerChange with no date (Android dismiss) hides picker without calling setMorningTime', () => {
    render(<SettingsTab />);

    fireEvent.press(screen.getByRole('button', { name: /Reminder time/i }));

    // Simulate dismiss (selectedDate is undefined)
    act(() => { mockOnChange({}, undefined); });

    expect(mockSetMorningTime).not.toHaveBeenCalled();
    expect(screen.queryByTestId('date-time-picker')).toBeNull();
  });

  it('time row is not rendered when morning notifications are disabled', () => {
    (useNotificationsEnabled as jest.Mock).mockReturnValue(makeNotificationsHook(false));
    render(<SettingsTab />);

    expect(screen.queryByRole('button', { name: /Reminder time/i })).toBeNull();
  });
});
