import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  Image,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { camera } from '../services/camera';
import { ai } from '../services/ai';
import { dialog } from '../services/dialog';
import { STARTER_TEXT } from '../services/starterText';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import Touchable from './Touchable';
import useImageUri from './useImageUri';
import { fonts } from '../theme/tokens';

export default function ChapterEditor({
  visible,
  chapter,
  chapterNumber,
  notice,
  onCancel,
  onSave,
  onDelete,
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [photo, setPhoto] = useState(null);
  const photoShown = useImageUri(photo);
  const [transcribing, setTranscribing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setTitle(chapter?.title || '');
      setContent(chapter?.content === STARTER_TEXT ? '' : chapter?.content || '');
      setPhoto(chapter?.photo || null);
      setSaving(false);
    }
  }, [visible, chapter]);

  const theme = colors.reader;
  const mutedColor = colors.textSecondary;
  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const canSave = (content.trim().length > 0 || !!photo) && !saving;

  const handleTakePhoto = async () => {
    const uri = await camera.capturePage();
    if (uri) setPhoto(uri);
  };

  const handleTranscribe = async () => {
    setTranscribing(true);
    try {
      const text = await ai.transcribePhoto(photo);
      if (text.trim() === 'SEM_TEXTO') {
        dialog.alert('Sem texto', 'Não encontrei texto legível nessa foto. Tente fotografar de novo com mais luz e a página inteira.');
      } else {
        setContent(prev => (prev.trim() ? `${prev.trim()}\n\n${text}` : text));
      }
    } catch (e) {
      dialog.alert('Falha na transcrição', e.message);
    } finally {
      setTranscribing(false);
    }
  };

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    await onSave({ title, content, photo });
    setSaving(false);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onCancel}
    >
      <SafeAreaProvider><SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={[styles.topBar, { backgroundColor: colors.surfaceWarm }]}>
            <Touchable onPress={onCancel} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={[styles.cancelText, { color: mutedColor }]}>Cancelar</Text>
            </Touchable>

            <Text style={[styles.topBarTitle, { color: theme.text }]}>
              {chapter ? 'Editar Capítulo' : 'Novo Capítulo'}
            </Text>

            <Touchable
              style={[styles.saveBtn, !canSave && styles.saveBtnDisabled]}
              onPress={handleSave}
              disabled={!canSave}
              activeOpacity={0.8}
            >
              <Text style={styles.saveBtnText}>{saving ? 'Salvando...' : 'Salvar'}</Text>
            </Touchable>
          </View>

          {notice && (
            <View style={styles.notice}>
              <Ionicons name="git-compare-outline" size={15} color={colors.accent} />
              <Text style={styles.noticeText}>{notice}</Text>
            </View>
          )}

          <View style={styles.body}>
            <Text style={[styles.label, { color: mutedColor }]}>
              CAPÍTULO {chapterNumber < 10 ? `0${chapterNumber}` : chapterNumber}
            </Text>
            <TextInput
              style={[styles.titleInput, { color: theme.text, borderBottomColor: colors.border }]}
              placeholder={`Capítulo ${chapterNumber}`}
              placeholderTextColor={colors.textMuted}
              value={title}
              onChangeText={setTitle}
              returnKeyType="next"
            />

            {photo && (
              <View style={styles.photoRow}>
                <Image source={{ uri: photoShown || undefined }} style={styles.photoThumb} />
                <Text style={[styles.photoLabel, { color: mutedColor }]}>Página fotografada</Text>
                {ai.isAvailable && (
                  <Touchable
                    style={styles.transcribeBtn}
                    onPress={handleTranscribe}
                    disabled={transcribing}
                    accessibilityLabel="Transcrever texto da foto"
                  >
                    {transcribing ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : (
                      <Ionicons name="sparkles" size={14} color={colors.primary} />
                    )}
                    <Text style={styles.transcribeText}>{transcribing ? 'Lendo...' : 'Transcrever'}</Text>
                  </Touchable>
                )}
                <Touchable
                  onPress={() => setPhoto(null)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityLabel="Remover foto"
                >
                  <Ionicons name="close-circle" size={22} color={colors.danger} />
                </Touchable>
              </View>
            )}

            <TextInput
              style={[styles.contentInput, { color: theme.text }]}
              placeholder="Comece a escrever aqui..."
              placeholderTextColor={colors.textMuted}
              value={content}
              onChangeText={setContent}
              multiline
              textAlignVertical="top"
              autoFocus
            />
          </View>

          <View style={[styles.footer, { borderTopColor: colors.borderLight }]}>
            <Text style={[styles.wordCount, { color: mutedColor }]}>
              {wordCount} {wordCount === 1 ? 'palavra' : 'palavras'}
            </Text>

            {keyboardVisible && (
              <Touchable
                style={styles.dismissBtn}
                onPress={() => Keyboard.dismiss()}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityLabel="Recolher teclado"
              >
                <Ionicons name="chevron-down" size={20} color={colors.primary} />
              </Touchable>
            )}

            <Touchable
              style={styles.cameraBtn}
              onPress={handleTakePhoto}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel="Fotografar página"
            >
              <Ionicons name="camera-outline" size={18} color={colors.primary} />
              <Text style={styles.cameraText}>Fotografar</Text>
            </Touchable>

            {chapter && onDelete && (
              <Touchable
                style={styles.deleteBtn}
                onPress={onDelete}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="trash-outline" size={16} color={colors.danger} />
                <Text style={styles.deleteText}>Excluir capítulo</Text>
              </Touchable>
            )}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView></SafeAreaProvider>
    </Modal>
  );
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
  },
  topBarTitle: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: fonts.heading,
  },
  saveBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  saveBtnDisabled: {
    opacity: 0.45,
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.onPrimary,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.warningLight,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  noticeText: {
    flex: 1,
    fontSize: 12,
    color: colors.warningText,
  },
  body: {
    flex: 1,
    paddingHorizontal: 22,
    paddingTop: 18,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginBottom: 6,
  },
  titleInput: {
    fontSize: 20,
    fontWeight: '700',
    fontFamily: fonts.heading,
    paddingVertical: 8,
    borderBottomWidth: 1,
    marginBottom: 14,
  },
  contentInput: {
    flex: 1,
    fontSize: 17,
    lineHeight: 28,
    fontFamily: fonts.heading,
    paddingBottom: 16,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  photoThumb: {
    width: 44,
    height: 60,
    borderRadius: 4,
    marginRight: 12,
  },
  photoLabel: {
    flex: 1,
    fontSize: 13,
  },
  transcribeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: colors.primaryLight,
    marginRight: 10,
  },
  transcribeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  dismissBtn: {
    padding: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cameraText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  wordCount: {
    fontSize: 12,
    fontWeight: '500',
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  deleteText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.danger,
  },
});
