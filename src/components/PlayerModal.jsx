import React from 'react';
import { Modal, View } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton, T } from './Ui';

function Player({ job }) {
  const player = useVideoPlayer({ uri: job.contentUri }, (p) => { p.play(); });
  return <VideoView player={player} style={{ flex: 1 }} nativeControls allowsFullscreen contentFit="contain" />;
}

/** Plays the finished file straight from MediaStore (video and audio). */
export function PlayerModal({ job, onClose }) {
  const insets = useSafeAreaInsets();
  if (!job) return null;
  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#000', paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 }}>
          <IconButton name="x" label="Close player" color="#DBDFDC" onPress={onClose} />
          <T size={15} weight="semibold" color="#DBDFDC" numberOfLines={1} style={{ flex: 1 }}>{job.title}</T>
        </View>
        <Player job={job} />
      </View>
    </Modal>
  );
}
