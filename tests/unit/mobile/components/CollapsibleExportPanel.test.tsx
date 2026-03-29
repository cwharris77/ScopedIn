jest.mock('@/components/ExportTasksPanel', () => ({
  ExportTasksPanel: ({ showHeader }: { showHeader?: boolean }) =>
    require('@testing-library/react-native').render === undefined
      ? null
      : require('react').createElement('View', {
          testID: 'export-panel',
          accessibilityLabel: `show-header:${showHeader}`,
        }),
}));

jest.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
}));

import { render, screen, fireEvent } from '@testing-library/react-native';
import { CollapsibleExportPanel } from '@/components/CollapsibleExportPanel';

describe('CollapsibleExportPanel', () => {
  it('renders collapsed by default — export panel not mounted', () => {
    render(<CollapsibleExportPanel />);

    expect(screen.queryByTestId('export-panel')).toBeNull();
  });

  it('toggle button has accessibilityState expanded=false initially', () => {
    render(<CollapsibleExportPanel />);

    const btn = screen.getByRole('button', { name: 'Export your data' });
    expect(btn.props.accessibilityState?.expanded).toBe(false);
  });

  it('pressing the header expands and mounts ExportTasksPanel', () => {
    render(<CollapsibleExportPanel />);

    fireEvent.press(screen.getByRole('button', { name: 'Export your data' }));

    expect(screen.getByTestId('export-panel')).toBeTruthy();
  });

  it('ExportTasksPanel is mounted with showHeader=false', () => {
    render(<CollapsibleExportPanel />);

    fireEvent.press(screen.getByRole('button', { name: 'Export your data' }));

    expect(screen.getByTestId('export-panel').props.accessibilityLabel).toBe(
      'show-header:false'
    );
  });

  it('pressing again collapses and unmounts ExportTasksPanel', () => {
    render(<CollapsibleExportPanel />);

    const btn = screen.getByRole('button', { name: 'Export your data' });
    fireEvent.press(btn);
    fireEvent.press(btn);

    expect(screen.queryByTestId('export-panel')).toBeNull();
    expect(btn.props.accessibilityState?.expanded).toBe(false);
  });

  it('shows hint text when collapsed', () => {
    render(<CollapsibleExportPanel />);

    expect(screen.getByText('CSV or JSON · pick date range')).toBeTruthy();
  });

  it('hides hint text when expanded', () => {
    render(<CollapsibleExportPanel />);

    fireEvent.press(screen.getByRole('button', { name: 'Export your data' }));

    expect(screen.queryByText('CSV or JSON · pick date range')).toBeNull();
  });
});
