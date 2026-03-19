import { Stack } from 'expo-router';

export default function ScreensLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#181922' },
        animationDuration: 500,
      }}>
      <Stack.Screen name="add-task" options={{ title: 'Add Task' }} />
      <Stack.Screen name="edit-task" options={{ title: 'Edit Task' }} />
      <Stack.Screen name="view-task" options={{ title: 'Task' }} />
      <Stack.Screen name="focus-session" options={{ title: 'Focus' }} />
      <Stack.Screen name="upgrade" options={{ title: 'Upgrade to Pro', presentation: 'modal' }} />
    </Stack>
  );
}
