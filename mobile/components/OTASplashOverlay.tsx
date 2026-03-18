import { Colors } from '@shared/constants/colors';
import { useMountEffect } from '@shared/hooks/useMountEffect';
import { useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';

interface Props {
  downloading: boolean;
}

function DownloadingFooter({ progress }: { progress: Animated.Value }) {
  useMountEffect(() => {
    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: 0.85,
      duration: 10000,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  });

  return (
    <View style={styles.footer}>
      <Text style={styles.label}>Installing update...</Text>
      <View style={styles.track}>
        <Animated.View
          style={[
            styles.bar,
            {
              width: progress.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
              }),
            },
          ]}
        />
      </View>
    </View>
  );
}

export function OTASplashOverlay({ downloading }: Props) {
  const progress = useRef(new Animated.Value(0)).current;

  return (
    <View style={styles.container}>
      <Image
        source={require('../assets/icons/splash-icon-light.png')}
        style={styles.logo}
        resizeMode="contain"
      />
      {downloading && <DownloadingFooter progress={progress} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 120,
    height: 120,
  },
  footer: {
    position: 'absolute',
    bottom: 64,
    left: 40,
    right: 40,
    gap: 10,
  },
  label: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 13,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  track: {
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  bar: {
    height: '100%',
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 2,
  },
});
