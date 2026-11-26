import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors, Radii } from '../../theme/tokens';

function formatMs(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function VoiceMessagePlayer({
  uri,
  durationMs,
  isMine,
}: {
  uri: string;
  durationMs: number | null;
  isMine: boolean;
}) {
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);

  const totalSec =
    status.duration && status.duration > 0
      ? status.duration
      : (durationMs ?? 0) / 1000;
  const currentSec = status.currentTime || 0;
  const progressPct =
    totalSec > 0 ? Math.min(100, Math.round((currentSec / totalSec) * 100)) : 0;

  const togglePlay = () => {
    if (status.playing) {
      player.pause();
    } else {
      if (status.didJustFinish || (totalSec > 0 && currentSec >= totalSec - 0.1)) {
        player.seekTo(0);
      }
      player.play();
    }
  };

  return (
    <View style={styles.row}>
      <Pressable
        onPress={togglePlay}
        style={[
          styles.playBtn,
          {
            backgroundColor: isMine ? 'rgba(255,255,255,0.22)' : Colors.primarySoft,
          },
        ]}
      >
        <Ionicons
          name={status.playing ? 'pause' : 'play'}
          size={18}
          color={isMine ? Colors.neutral : Colors.primary}
        />
      </Pressable>

      <View style={styles.trackWrap}>
        <View
          style={[
            styles.trackBg,
            {
              backgroundColor: isMine
                ? 'rgba(255,255,255,0.3)'
                : Colors.border,
            },
          ]}
        >
          <View
            style={[
              styles.trackFill,
              {
                width: `${progressPct}%`,
                backgroundColor: isMine ? Colors.neutral : Colors.primary,
              },
            ]}
          />
        </View>
        <Text
          style={[
            styles.duration,
            { color: isMine ? 'rgba(255,255,255,0.85)' : Colors.muted },
          ]}
        >
          {status.playing
            ? formatMs(currentSec * 1000)
            : formatMs(durationMs ?? totalSec * 1000)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 200,
    paddingVertical: 2,
  },
  playBtn: {
    width: 34,
    height: 34,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackWrap: {
    flex: 1,
    gap: 4,
  },
  trackBg: {
    height: 4,
    borderRadius: Radii.full,
    overflow: 'hidden',
  },
  trackFill: {
    height: '100%',
    borderRadius: Radii.full,
  },
  duration: {
    fontSize: 11,
    fontWeight: '500',
  },
});
