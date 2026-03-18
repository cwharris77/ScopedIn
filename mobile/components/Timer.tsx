import { Task } from '@shared/types';
import { useElapsedSeconds } from '@shared/hooks/useElapsedSeconds';
import { msToDisplay } from '@shared/utils/time';
import { Pressable, Text, TextInput, View } from 'react-native';

type TimerProps = {
  task: Task;
  onUpdate: (updates: Partial<Task>, immediate?: boolean) => void;
};

export function Timer({ task, onUpdate }: TimerProps) {
  const elapsedSeconds = useElapsedSeconds(task);
  const isRunning = !!task.started_at;

  const handleToggle = () => {
    if (isRunning) {
      const start = new Date(task.started_at!).getTime();
      const delta = Math.floor((Date.now() - start) / 1000);
      onUpdate({ actual_seconds: (task.actual_seconds || 0) + delta, started_at: null }, true);
    } else {
      onUpdate({ started_at: new Date().toISOString() }, true);
    }
  };

  return (
    <View className="flex-row items-center justify-between gap-3 py-2">
      {/* Estimate */}
      <View className="flex-1 gap-1">
        <Text className="text-xs font-bold text-gray-400">ESTIMATE (MIN)</Text>
        <TextInput
          className="p-0 text-base text-white"
          value={task.estimated_minutes?.toString()}
          onChange={(e) => {
            const val = parseInt(e.nativeEvent.text) || 0;
            onUpdate({ estimated_minutes: val });
          }}
          keyboardType="numeric"
        />
      </View>

      {/* Play/Pause */}
      <Pressable
        onPress={handleToggle}
        className={`h-16 w-16 items-center justify-center rounded-full ${isRunning ? 'bg-orange-500' : 'bg-green-500'}`}>
        <Text className="text-2xl text-white">{isRunning ? '⏸' : '▶'}</Text>
      </Pressable>

      {/* Elapsed */}
      <View className="flex-1 items-end gap-1">
        <Text className="text-xs font-bold text-gray-400">ELAPSED</Text>
        <Text className="font-mono text-2xl font-bold text-white">
          {msToDisplay(elapsedSeconds * 1000)}
        </Text>
      </View>
    </View>
  );
}
