import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FilterBar } from '@/components/FilterBar';
import { mockTag, mockProject } from '../../../helpers/fixtures';
import { SORT_OPTIONS } from '@shared/constants/tasks';

const defaultProps = () => ({
  tags: [
    mockTag({ id: 'tag-1', name: 'Bug' }),
    mockTag({ id: 'tag-2', name: 'Feature' }),
  ],
  projects: [],
  selectedTagIds: new Set<string>(),
  selectedProjectIds: new Set<string>(),
  selectedPriorities: new Set<string>() as Set<'low' | 'medium' | 'high'>,
  searchQuery: '',
  onSearchChange: vi.fn(),
  onTagToggle: vi.fn(),
  onProjectToggle: vi.fn(),
  onPriorityToggle: vi.fn(),
  onClearFilters: vi.fn(),
  sortOption: 'newest' as const,
  onSortChange: vi.fn(),
});

describe('FilterBar', () => {
  it('renders sort dropdown and filter button', () => {
    render(<FilterBar {...defaultProps()} />);

    expect(screen.getByRole('combobox')).toBeInTheDocument();
  });

  it('opens filter panel and shows tags when filter button is clicked', async () => {
    const user = userEvent.setup();
    render(<FilterBar {...defaultProps()} />);

    await user.click(screen.getByRole('button', { name: 'Open filters' }));

    expect(screen.getByText('Bug')).toBeInTheDocument();
    expect(screen.getByText('Feature')).toBeInTheDocument();
  });

  it('calls onTagToggle when a tag is clicked in the panel', async () => {
    const user = userEvent.setup();
    const props = defaultProps();
    render(<FilterBar {...props} />);

    await user.click(screen.getByRole('button', { name: 'Open filters' }));
    await user.click(screen.getByText('Bug'));
    expect(props.onTagToggle).toHaveBeenCalledWith('tag-1');
  });

  it('calls onClearFilters when Clear All Filters is clicked', async () => {
    const user = userEvent.setup();
    const props = defaultProps();
    props.selectedTagIds = new Set(['tag-1']);
    render(<FilterBar {...props} />);

    await user.click(screen.getByRole('button', { name: 'Open filters' }));
    await user.click(screen.getByText('Clear All Filters'));
    expect(props.onClearFilters).toHaveBeenCalled();
  });

  it('renders sort dropdown with all options', () => {
    render(<FilterBar {...defaultProps()} />);

    for (const opt of SORT_OPTIONS) {
      expect(screen.getByText(opt.label)).toBeInTheDocument();
    }
  });

  it('calls onSortChange when sort option changes', async () => {
    const user = userEvent.setup();
    const props = defaultProps();
    render(<FilterBar {...props} />);

    await user.selectOptions(screen.getByRole('combobox'), 'oldest');
    expect(props.onSortChange).toHaveBeenCalledWith('oldest');
  });

  it('shows active filter chips when tags are selected', () => {
    const props = defaultProps();
    props.selectedTagIds = new Set(['tag-1']);
    render(<FilterBar {...props} />);

    expect(screen.getByText('Bug')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open filters' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
  });

  it('renders search input with placeholder', () => {
    render(<FilterBar {...defaultProps()} />);
    expect(screen.getByPlaceholderText('Search tasks...')).toBeInTheDocument();
    expect(screen.getByLabelText('Search tasks by name or description')).toBeInTheDocument();
  });

  it('calls onSearchChange when typing in search input', async () => {
    const user = userEvent.setup();
    const props = defaultProps();
    render(<FilterBar {...props} />);
    await user.type(screen.getByPlaceholderText('Search tasks...'), 'bug');
    expect(props.onSearchChange).toHaveBeenCalled();
  });

  it('shows project filter when projects are provided', async () => {
    const user = userEvent.setup();
    const props = defaultProps();
    props.projects = [mockProject({ id: 'p1', name: 'Work' })];
    render(<FilterBar {...props} />);

    await user.click(screen.getByRole('button', { name: 'Open filters' }));
    expect(screen.getByText('Projects')).toBeInTheDocument();
    expect(screen.getByText('Work')).toBeInTheDocument();
  });

  it('shows priority filter and calls onPriorityToggle when priority is clicked', async () => {
    const user = userEvent.setup();
    const props = defaultProps();
    render(<FilterBar {...props} />);

    await user.click(screen.getByRole('button', { name: 'Open filters' }));
    expect(screen.getByText('Priority')).toBeInTheDocument();
    await user.click(screen.getByText('high'));
    expect(props.onPriorityToggle).toHaveBeenCalledWith('high');
  });
});
