import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CollapsibleExportPanel } from '@/components/CollapsibleExportPanel';

vi.mock('@/components/ExportTasksPanel', () => ({
  ExportTasksPanel: ({ showHeader }: { showHeader?: boolean }) => (
    <div data-testid="export-panel" data-show-header={String(showHeader)} />
  ),
}));

describe('CollapsibleExportPanel', () => {
  it('renders collapsed by default — export panel not mounted', () => {
    render(<CollapsibleExportPanel />);

    expect(screen.queryByTestId('export-panel')).not.toBeInTheDocument();
  });

  it('toggle button starts with aria-expanded=false', () => {
    render(<CollapsibleExportPanel />);

    expect(screen.getByRole('button', { name: /export your data/i })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
  });

  it('clicking the button expands and mounts ExportTasksPanel', async () => {
    const user = userEvent.setup();
    render(<CollapsibleExportPanel />);

    await user.click(screen.getByRole('button', { name: /export your data/i }));

    expect(screen.getByTestId('export-panel')).toBeInTheDocument();
    expect(screen.getByRole('button')).toHaveAttribute('aria-expanded', 'true');
  });

  it('ExportTasksPanel is mounted with showHeader=false', async () => {
    const user = userEvent.setup();
    render(<CollapsibleExportPanel />);

    await user.click(screen.getByRole('button', { name: /export your data/i }));

    expect(screen.getByTestId('export-panel')).toHaveAttribute('data-show-header', 'false');
  });

  it('clicking again collapses and unmounts ExportTasksPanel', async () => {
    const user = userEvent.setup();
    render(<CollapsibleExportPanel />);

    const btn = screen.getByRole('button', { name: /export your data/i });
    await user.click(btn);
    await user.click(btn);

    expect(screen.queryByTestId('export-panel')).not.toBeInTheDocument();
    expect(btn).toHaveAttribute('aria-expanded', 'false');
  });

  it('shows hint text when collapsed', () => {
    render(<CollapsibleExportPanel />);

    expect(screen.getByText(/CSV or JSON/i)).toBeInTheDocument();
  });

  it('hides hint text when expanded', async () => {
    const user = userEvent.setup();
    render(<CollapsibleExportPanel />);

    await user.click(screen.getByRole('button', { name: /export your data/i }));

    expect(screen.queryByText(/CSV or JSON/i)).not.toBeInTheDocument();
  });
});
