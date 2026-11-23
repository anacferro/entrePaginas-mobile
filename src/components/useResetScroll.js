import { useEffect } from 'react';
import { useNavigation } from '@react-navigation/native';

export default function useResetScroll(ref) {
  const navigation = useNavigation();
  useEffect(
    () => navigation.addListener('tabPress', () => ref.current?.scrollTo({ x: 0, y: 0, animated: false })),
    [navigation, ref]
  );
}
