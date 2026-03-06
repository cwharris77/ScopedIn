/**
 * App entry point. Registers Expo Router and the Android widget task handler.
 */

import 'expo-router/entry';
import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { taskWidgetTaskHandler } from './widgets/taskWidgetTaskHandler';

registerWidgetTaskHandler(taskWidgetTaskHandler);
