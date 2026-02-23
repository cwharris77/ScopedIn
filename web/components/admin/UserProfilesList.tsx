'use client';

import { DataTable, DateField, DateInput, List, SelectInput, TextField } from 'shadcn-admin-kit';

const userProfilesFilters = [
  <SelectInput
    key="platform"
    source="platform"
    choices={[
      { id: 'web', name: 'Web' },
      { id: 'mobile', name: 'Mobile' },
    ]}
    emptyText="All platforms"
    emptyValue=""
    label="Platform"
  />,
  <DateInput key="joined_gte" source="created_at@gte" label="Joined after" />,
  <DateInput key="joined_lte" source="created_at@lte" label="Joined before" />,
];

export function UserProfilesList() {
  return (
    <List filters={userProfilesFilters} sort={{ field: 'created_at', order: 'DESC' }}>
      <DataTable>
        <DataTable.Col source="id">
          <TextField source="id" />
        </DataTable.Col>
        <DataTable.Col source="tier" />
        <DataTable.Col source="platform" />
        <DataTable.Col source="created_at">
          <DateField source="created_at" showTime={false} />
        </DataTable.Col>
      </DataTable>
    </List>
  );
}
