import { Colors } from '@/constants/colors';
import { BaseToast, ErrorToast, type ToastConfig } from 'react-native-toast-message';

const baseStyle = {
  borderLeftWidth: 0,
  backgroundColor: Colors.backgroundSecondary,
  borderRadius: 12,
  borderWidth: 1,
  borderColor: Colors.border,
  shadowColor: Colors.black,
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.3,
  shadowRadius: 8,
  elevation: 8,
  paddingHorizontal: 16,
  paddingVertical: 12,
  height: 'auto' as const,
  minHeight: 64,
};

const textStyle = {
  text1Style: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: Colors.text,
  },
  text2Style: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
};

export const toastConfig: ToastConfig = {
  success: (props) => (
    <BaseToast
      {...props}
      style={{ ...baseStyle, borderLeftWidth: 3, borderLeftColor: Colors.success }}
      text2NumberOfLines={0}
      {...textStyle}
    />
  ),
  error: (props) => (
    <ErrorToast
      {...props}
      style={{ ...baseStyle, borderLeftWidth: 3, borderLeftColor: Colors.danger }}
      text2NumberOfLines={0}
      {...textStyle}
    />
  ),
  info: (props) => (
    <BaseToast
      {...props}
      style={{ ...baseStyle, borderLeftWidth: 3, borderLeftColor: Colors.primary }}
      text2NumberOfLines={0}
      {...textStyle}
    />
  ),
};
