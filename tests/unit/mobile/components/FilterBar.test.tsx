import { render, screen } from '@testing-library/react-native';
import { fireEvent } from '@testing-library/react-native';
import { FilterBar } from '@/components/FilterBar';

jest.mock('react-native-popover-view', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: ({ children, isVisible, from }: { children: React.ReactNode; isVisible?: boolean; from: React.ReactElement }) =>
      React.createElement(
        View,
        { testID: 'popover-wrapper' },
        from,
        isVisible ? React.createElement(View, { testID: 'filter-popover' }, children) : null
      ),
    PopoverPlacement: { BOTTOM: 'bottom' },
  };
});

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
  selectedProjectIds: new Set<string>(),
  selectedPriorities: new Set<string>() as Set<'low' | 'medium' | 'high'>,
  searchQuery: '',
  onSearchChange: jest.fn(),
  onTagToggle: jest.fn(),
  onProjectToggle: jest.fn(),
  onPriorityToggle: jest.fn(),
  onClearFilters: jest.fn(),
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

  it('opens filter popover and shows tags when filter button is pressed', () => {
    render(<FilterBar {...defaultProps} />);

    fireEvent.press(screen.getByLabelText('Open filters'));

    expect(screen.getByText('Bug')).toBeOnTheScreen();
    expect(screen.getByText('Feature')).toBeOnTheScreen();
  });

  it('calls onTagToggle when tag is pressed in popover', () => {
    const onTagToggle = jest.fn();
    render(<FilterBar {...defaultProps} onTagToggle={onTagToggle} />);

    fireEvent.press(screen.getByLabelText('Open filters'));
    fireEvent.press(screen.getByText('Bug'));

    expect(onTagToggle).toHaveBeenCalledWith('tag-1');
  });

  it('calls onClearFilters when Clear All Filters is pressed', () => {
    const onClearFilters = jest.fn();
    render(
      <FilterBar
        {...defaultProps}
        selectedTagIds={new Set(['tag-1'])}
        selectedPriorities={new Set(['high'])}
        searchQuery="test"
        onClearFilters={onClearFilters}
      />
    );

    fireEvent.press(screen.getByLabelText('Open filters'));
    fireEvent.press(screen.getByText('Clear All Filters'));

    expect(onClearFilters).toHaveBeenCalled();
  });

  it('shows active project chip and calls onProjectToggle when tapped', () => {
    const onProjectToggle = jest.fn();
    render(
      <FilterBar
        {...defaultProps}
        projects={[createProject('proj-1', 'My Project')]}
        selectedProjectIds={new Set(['proj-1'])}
        onProjectToggle={onProjectToggle}
      />
    );

    expect(screen.getByText('My Project')).toBeOnTheScreen();
    fireEvent.press(screen.getByText('My Project'));
    expect(onProjectToggle).toHaveBeenCalledWith('proj-1');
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

  it('shows projects section and toggles project selection', () => {
    const onProjectToggle = jest.fn();
    render(
      <FilterBar
        {...defaultProps}
        projects={[createProject('proj-1', 'Alpha'), createProject('proj-2', 'Beta')]}
        selectedProjectIds={new Set()}
        onProjectToggle={onProjectToggle}
      />
    );

    fireEvent.press(screen.getByLabelText('Open filters'));
    expect(screen.getByText('PROJECTS')).toBeOnTheScreen();
    expect(screen.getByText('Alpha')).toBeOnTheScreen();
    expect(screen.getByText('Beta')).toBeOnTheScreen();

    fireEvent.press(screen.getByText('Alpha'));
    expect(onProjectToggle).toHaveBeenCalledWith('proj-1');
  });

  it('shows priority filter and calls onPriorityToggle when priority is pressed', () => {
    const onPriorityToggle = jest.fn();
    render(<FilterBar {...defaultProps} onPriorityToggle={onPriorityToggle} />);

    fireEvent.press(screen.getByLabelText('Open filters'));
    expect(screen.getByText('PRIORITY')).toBeOnTheScreen();
    fireEvent.press(screen.getByText('High'));
    expect(onPriorityToggle).toHaveBeenCalledWith('high');
  });

  it('deselects project when tapping active project in popover', () => {
    const onProjectToggle = jest.fn();
    render(
      <FilterBar
        {...defaultProps}
        projects={[createProject('proj-1', 'Alpha')]}
        selectedProjectIds={new Set(['proj-1'])}
        onProjectToggle={onProjectToggle}
      />
    );

    fireEvent.press(screen.getByLabelText('Open filters'));
    const alphas = screen.getAllByText('Alpha');
    fireEvent.press(alphas[1]);
    expect(onProjectToggle).toHaveBeenCalledWith('proj-1');
  });
});
