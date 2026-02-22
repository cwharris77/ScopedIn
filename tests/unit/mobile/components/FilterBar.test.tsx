import { render, screen } from '@testing-library/react-native';
import { fireEvent } from '@testing-library/react-native';
import { FilterBar } from '@/components/FilterBar';

const createTag = (id: string, name: string) => ({
  id,
  user_id: 'u1',
  name,
  color: '#087f8c',
  created_at: new Date().toISOString(),
});

const createProject = (id: string, name: string) => ({
  id,
  user_id: 'u1',
  name,
  color: '#087f8c',
  archived: false,
  created_at: new Date().toISOString(),
});

const defaultProps = {
  tags: [createTag('tag-1', 'Bug'), createTag('tag-2', 'Feature')],
  projects: [],
  selectedTagIds: new Set<string>(),
  selectedProjectId: null as string | null,
  selectedPriority: null as 'low' | 'medium' | 'high' | null,
  searchQuery: '',
  onSearchChange: jest.fn(),
  onTagToggle: jest.fn(),
  onPriorityChange: jest.fn(),
  onClearTagFilters: jest.fn(),
  onProjectChange: jest.fn(),
  sortBy: 'newest' as const,
  onSortChange: jest.fn(),
  itemCount: 10,
};

describe('FilterBar', () => {
  it('renders search input with placeholder', () => {
    render(<FilterBar {...defaultProps} />);
    expect(screen.getByPlaceholderText('Search tasks...')).toBeOnTheScreen();
    expect(screen.getByLabelText('Search tasks by name or description')).toBeOnTheScreen();
  });

  it('renders sort dropdown with selected option', () => {
    render(<FilterBar {...defaultProps} />);
    expect(screen.getByText('Newest First')).toBeOnTheScreen();
  });

  it('opens filter sheet when filter button is pressed', () => {
    render(<FilterBar {...defaultProps} />);

    fireEvent.press(screen.getByLabelText('Open filters'));

    expect(screen.getByText('Bug')).toBeOnTheScreen();
    expect(screen.getByText('Feature')).toBeOnTheScreen();
  });

  it('calls onTagToggle when tag is pressed in sheet', () => {
    const onTagToggle = jest.fn();
    render(<FilterBar {...defaultProps} onTagToggle={onTagToggle} />);

    fireEvent.press(screen.getByLabelText('Open filters'));
    fireEvent.press(screen.getByText('Bug'));

    expect(onTagToggle).toHaveBeenCalledWith('tag-1');
  });

  it('calls onSearchChange, onProjectChange, onPriorityChange, onClearTagFilters when Clear All Filters is pressed', () => {
    const onSearchChange = jest.fn();
    const onClearTagFilters = jest.fn();
    const onProjectChange = jest.fn();
    const onPriorityChange = jest.fn();
    render(
      <FilterBar
        {...defaultProps}
        selectedTagIds={new Set(['tag-1'])}
        selectedPriority="high"
        searchQuery="test"
        onSearchChange={onSearchChange}
        onClearTagFilters={onClearTagFilters}
        onProjectChange={onProjectChange}
        onPriorityChange={onPriorityChange}
      />
    );

    fireEvent.press(screen.getByLabelText('Open filters'));
    fireEvent.press(screen.getByText('Clear All Filters'));

    expect(onSearchChange).toHaveBeenCalledWith('');
    expect(onClearTagFilters).toHaveBeenCalled();
    expect(onProjectChange).toHaveBeenCalledWith(null);
    expect(onPriorityChange).toHaveBeenCalledWith(null);
  });

  it('shows active project chip and calls onProjectChange(null) when tapped', () => {
    const onProjectChange = jest.fn();
    render(
      <FilterBar
        {...defaultProps}
        projects={[createProject('proj-1', 'My Project')]}
        selectedProjectId="proj-1"
        onProjectChange={onProjectChange}
      />
    );

    expect(screen.getByText('My Project')).toBeOnTheScreen();
    fireEvent.press(screen.getByText('My Project'));
    expect(onProjectChange).toHaveBeenCalledWith(null);
  });

  it('shows active tag chips and calls onTagToggle when chip is pressed', () => {
    const onTagToggle = jest.fn();
    render(
      <FilterBar
        {...defaultProps}
        selectedTagIds={new Set(['tag-1'])}
        onTagToggle={onTagToggle}
      />
    );

    expect(screen.getByText('Bug')).toBeOnTheScreen();
    fireEvent.press(screen.getByText('Bug'));
    expect(onTagToggle).toHaveBeenCalledWith('tag-1');
  });

  it('shows projects section in sheet and toggles project selection', () => {
    const onProjectChange = jest.fn();
    render(
      <FilterBar
        {...defaultProps}
        projects={[createProject('proj-1', 'Alpha'), createProject('proj-2', 'Beta')]}
        selectedProjectId={null}
        onProjectChange={onProjectChange}
      />
    );

    fireEvent.press(screen.getByLabelText('Open filters'));
    expect(screen.getByText('Projects')).toBeOnTheScreen();
    expect(screen.getByText('Alpha')).toBeOnTheScreen();
    expect(screen.getByText('Beta')).toBeOnTheScreen();

    fireEvent.press(screen.getByText('Alpha'));
    expect(onProjectChange).toHaveBeenCalledWith('proj-1');
  });

  it('shows priority filter and calls onPriorityChange when priority is pressed', () => {
    const onPriorityChange = jest.fn();
    render(<FilterBar {...defaultProps} onPriorityChange={onPriorityChange} />);

    fireEvent.press(screen.getByLabelText('Open filters'));
    expect(screen.getByText('Priority')).toBeOnTheScreen();
    fireEvent.press(screen.getByText('High'));
    expect(onPriorityChange).toHaveBeenCalledWith('high');
  });

  it('deselects project when tapping active project in sheet', () => {
    const onProjectChange = jest.fn();
    render(
      <FilterBar
        {...defaultProps}
        projects={[createProject('proj-1', 'Alpha')]}
        selectedProjectId="proj-1"
        onProjectChange={onProjectChange}
      />
    );

    fireEvent.press(screen.getByLabelText('Open filters'));
    const alphas = screen.getAllByText('Alpha');
    fireEvent.press(alphas[1]);
    expect(onProjectChange).toHaveBeenCalledWith(null);
  });
});
