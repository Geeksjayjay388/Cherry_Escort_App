import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Lock, Mail, ShieldCheck, X } from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import { C, GoogleGIcon } from './CherryUI';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

export function GoogleAuthDropUpModal() {
  const insets = useSafeAreaInsets();
  const {
    googleOAuthSheetUrl,
    closeGoogleOAuthSheet,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
  } = useCherry();

  const slideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  const backdropAnim = useRef(new Animated.Value(0)).current;

  const [mode, setMode] = useState<'google' | 'email'>('google');
  const [exchanging, setExchanging] = useState(false);
  const [googleError, setGoogleError] = useState('');

  const [emailTab, setEmailTab] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState('');
  const [emailInfo, setEmailInfo] = useState('');
  const [emailBusy, setEmailBusy] = useState(false);

  const visible = Boolean(googleOAuthSheetUrl);

  useEffect(() => {
    if (visible) {
      setMode('google');
      setExchanging(false);
      setGoogleError('');
      setEmailError('');
      setEmailInfo('');
      Animated.parallel([
        Animated.timing(backdropAnim, {
          toValue: 1,
          duration: 240,
          useNativeDriver: true,
        }),
        Animated.spring(slideAnim, {
          toValue: 0,
          damping: 22,
          stiffness: 220,
          mass: 0.9,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      slideAnim.setValue(SCREEN_HEIGHT);
      backdropAnim.setValue(0);
    }
  }, [visible, backdropAnim, slideAnim]);

  const handleClose = () => {
    Animated.parallel([
      Animated.timing(backdropAnim, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: SCREEN_HEIGHT,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      closeGoogleOAuthSheet();
    });
  };

  const handleGoogleContinue = async () => {
    setGoogleError('');
    setExchanging(true);
    try {
      const result = await signInWithGoogle();
      if (!result.ok && !result.cancelled && result.error) setGoogleError(result.error);
    } catch (cause) {
      setGoogleError(cause instanceof Error ? cause.message : 'Google sign-in failed. Please try again.');
    } finally {
      setExchanging(false);
    }
  };

  const handleEmailSubmit = async () => {
    setEmailError('');
    setEmailInfo('');
    if (!email.trim() || !password) {
      setEmailError('Enter your email and password.');
      return;
    }
    setEmailBusy(true);
    try {
      if (emailTab === 'signin') {
        const res = await signInWithEmail(email, password);
        if (!res.ok) setEmailError(res.error || 'Could not sign in.');
      } else {
        const res = await signUpWithEmail(email, password);
        if (!res.ok) setEmailError(res.error || 'Could not create account.');
        else if (res.needsConfirmation) {
          setEmailInfo('Check your inbox to confirm your email, then sign in.');
        }
      }
    } finally {
      setEmailBusy(false);
    }
  };

  if (!visible || !googleOAuthSheetUrl) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <View style={styles.overlay}>
        <Animated.View style={[styles.backdrop, { opacity: backdropAnim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        </Animated.View>

        <Animated.View
          style={[
            styles.sheet,
            {
              height:
                mode === 'google'
                  ? Math.min(Math.max(SCREEN_HEIGHT * 0.64, 480), 540)
                  : Math.min(SCREEN_HEIGHT * 0.68, 620),
              paddingBottom: Math.max(insets.bottom, 16) + 8,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          {/* iOS Handle */}
          <View style={styles.handleWrap}>
            <View style={styles.handle} />
          </View>

          {/* Sheet Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.googleCircle}>
                {mode === 'google' ? <GoogleGIcon size={16} /> : <Mail size={15} color={C.roseButton} />}
              </View>
              <View>
                <Text style={styles.title}>
                  {mode === 'google' ? 'Sign in with Google' : 'Sign in with Email'}
                </Text>
                <View style={styles.secureRow}>
                  <Lock size={10} color={C.emerald} />
                  <Text style={styles.secureText}>{mode === 'google' ? 'Google account picker · stays in Cherry' : 'Secure Cherry sign-in'}</Text>
                </View>
              </View>
            </View>

            <View style={styles.headerActions}>
              <Pressable onPress={handleClose} style={styles.iconBtn} accessibilityLabel="Close sign in">
                <X size={17} color={C.ink} />
              </Pressable>
            </View>
          </View>

          {/* Choose Google or Cherry email sign-in */}
          <View style={styles.segmentWrap}>
            <Pressable
              onPress={() => setMode('google')}
              style={[styles.segmentBtn, mode === 'google' && styles.segmentBtnActive]}
            >
              <GoogleGIcon size={14} />
              <Text
                numberOfLines={1}
                style={[styles.segmentText, mode === 'google' && styles.segmentTextActive]}
              >
                Google Account
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setMode('email')}
              style={[styles.segmentBtn, mode === 'email' && styles.segmentBtnActive]}
            >
              <Mail size={14} color={mode === 'email' ? C.white : C.muted} />
              <Text
                numberOfLines={1}
                style={[styles.segmentText, mode === 'email' && styles.segmentTextActive]}
              >
                Email &amp; Password
              </Text>
            </Pressable>
          </View>

          {/* Content Body */}
          {mode === 'google' ? (
            <View style={styles.googleBody}>
              <View style={styles.accountIcon}><GoogleGIcon size={27} /></View>
              <Text style={styles.accountTitle}>Choose a Google account</Text>
              <Text style={styles.accountCopy}>
                Choose an account saved on this phone. Existing Cherry accounts sign in, and new accounts can join right away.
              </Text>
              {googleError ? <Text style={styles.errorText}>{googleError}</Text> : null}
              <Pressable
                onPress={() => void handleGoogleContinue()}
                disabled={exchanging}
                style={[styles.googleContinueBtn, exchanging && { opacity: 0.65 }]}
              >
                {exchanging ? <ActivityIndicator color="#FFFFFF" /> : <><GoogleGIcon size={17} /><Text style={styles.googleContinueText}>Choose Google account</Text></>}
              </Pressable>
              <Text style={styles.browserNote}>Google’s secure account picker opens over Cherry. You’ll return here after sign-in.</Text>
            </View>
          ) : (
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              style={styles.emailBody}
            >
              <View style={styles.emailModeRow}>
                <Pressable
                  onPress={() => setEmailTab('signin')}
                  style={[styles.emailModeBtn, emailTab === 'signin' && styles.emailModeBtnActive]}
                >
                  <Text style={[styles.emailModeText, emailTab === 'signin' && styles.emailModeTextActive]}>
                    Sign In
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setEmailTab('signup')}
                  style={[styles.emailModeBtn, emailTab === 'signup' && styles.emailModeBtnActive]}
                >
                  <Text style={[styles.emailModeText, emailTab === 'signup' && styles.emailModeTextActive]}>
                    Create Account
                  </Text>
                </Pressable>
              </View>

              <Text style={styles.inputLabel}>Email address</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor="#9A8991"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                style={styles.input}
              />

              <Text style={styles.inputLabel}>Password</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor="#9A8991"
                secureTextEntry
                autoCapitalize="none"
                style={styles.input}
              />

              {emailError ? <Text style={styles.errorText}>{emailError}</Text> : null}
              {emailInfo ? <Text style={styles.infoText}>{emailInfo}</Text> : null}

              <Pressable
                onPress={() => void handleEmailSubmit()}
                disabled={emailBusy}
                style={[styles.submitBtn, emailBusy && { opacity: 0.6 }]}
              >
                {emailBusy ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitBtnText}>
                    {emailTab === 'signin' ? 'Sign in to Cherry' : 'Create Cherry Account'}
                  </Text>
                )}
              </Pressable>

              <View style={styles.securityNote}>
                <ShieldCheck size={15} color={C.emerald} />
                <Text style={styles.securityNoteText}>
                  Email sign-in and Google account selection are handled securely in the app.
                </Text>
              </View>
            </KeyboardAvoidingView>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(20, 9, 15, 0.72)',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -8 },
    elevation: 16,
  },
  handleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E2D4DB',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3E8ED',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  googleCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FAF5F7',
    borderWidth: 1,
    borderColor: '#EFE0E7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: '#25131F',
  },
  secureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 1,
  },
  secureText: {
    fontSize: 11,
    color: '#059669',
    fontWeight: '600',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FAF4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentWrap: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginVertical: 10,
    padding: 4,
    borderRadius: 16,
    backgroundColor: '#F5ECEF',
    gap: 6,
  },
  segmentBtn: {
    flex: 1,
    minWidth: 0,
    height: 36,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 5,
  },
  segmentBtnActive: {
    backgroundColor: '#351923',
  },
  segmentText: {
    flexShrink: 1,
    fontSize: 11.5,
    fontWeight: '600',
    color: '#6B5362',
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  googleBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 24,
  },
  accountIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 1,
    borderColor: '#EFE0E7',
    backgroundColor: '#FAF5F7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  accountTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#25131F',
    textAlign: 'center',
  },
  accountCopy: {
    maxWidth: 360,
    marginTop: 8,
    marginBottom: 18,
    color: '#6B5362',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  googleContinueBtn: {
    width: '100%',
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: '#351923',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  googleContinueText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  browserNote: {
    marginTop: 10,
    color: '#8B7C83',
    fontSize: 10,
    textAlign: 'center',
  },
  emailBody: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  emailModeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  emailModeBtn: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EFE0E7',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF9FA',
  },
  emailModeBtnActive: {
    borderColor: '#C13F69',
    backgroundColor: '#FCE7EF',
  },
  emailModeText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B5362',
  },
  emailModeTextActive: {
    color: '#C13F69',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#351923',
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E8DCE1',
    backgroundColor: '#FAF7F8',
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#25131F',
  },
  errorText: {
    marginTop: 10,
    fontSize: 12,
    color: '#BE123C',
    backgroundColor: '#FFF1F2',
    borderRadius: 10,
    padding: 10,
  },
  infoText: {
    marginTop: 10,
    fontSize: 12,
    color: '#047857',
    backgroundColor: '#ECFDF5',
    borderRadius: 10,
    padding: 10,
  },
  submitBtn: {
    marginTop: 18,
    height: 50,
    borderRadius: 16,
    backgroundColor: '#C13F69',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  securityNote: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderRadius: 12,
    padding: 12,
  },
  securityNoteText: {
    flex: 1,
    fontSize: 11.5,
    color: '#065F46',
    lineHeight: 16,
  },
});
