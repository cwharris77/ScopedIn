import React from 'react';
import { ActivityIndicator } from 'react-native';
import { render } from '@testing-library/react-native';
import Loading from '@/components/Loading';

describe('Loading', () => {
  it('renders ActivityIndicator', () => {
    const { UNSAFE_getByType } = render(<Loading />);
    expect(UNSAFE_getByType(ActivityIndicator)).toBeTruthy();
  });
});
