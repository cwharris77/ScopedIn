import { Stack } from 'expo-router';

export default function ScreensLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#181922' } }}>
      <Stack.Screen name="add-task" options={{ title: 'Add Task' }} />
      <Stack.Screen name="edit-task" options={{ title: 'Edit Task' }} />
    </Stack>
  );
}
