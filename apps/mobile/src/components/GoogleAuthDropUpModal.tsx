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
import { WebView, type WebViewNavigation } from 'react-native-webview';
import { Lock, Mail, RefreshCw, ShieldCheck, X } from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import { C, GoogleGIcon } from './CherryUI';

const AuthWebView = WebView as unknown as React.ComponentType<any>;
const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const CLEAN_MOBILE_USER_AGENT =
  Platform.OS === 'android'
    ? 'Mozilla/5.0 (Linux; Android 14; Pixel 8 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36'
    : 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

export function GoogleAuthDropUpModal() {
  const insets = useSafeAreaInsets();
  const {
    googleOAuthSheetUrl,
    googleOAuthRedirectUri,
    closeGoogleOAuthSheet,
    completeOAuthCallbackUrl,
    signInWithEmail,
    signUpWithEmail,
  } = useCherry();

  const slideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  const backdropAnim = useRef(new Animated.Value(0)).current;
  const webViewRef = useRef<{ reload?: () => void } | null>(null);

  const [mode, setMode] = useState<'google' | 'email'>('google');
  const [webLoading, setWebLoading] = useState(true);
  const [exchanging, setExchanging] = useState(false);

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
      setWebLoading(true);
      setExchanging(false);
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

  const maybeHandleUrl = (url: string): boolean => {
    if (!url) return true;
    const isCherryScheme = url.startsWith('cherry://') || url.startsWith(googleOAuthRedirectUri);
    const hasCallbackTokens =
      (url.includes('?code=') || url.includes('&code=') || url.includes('#access_token=') || url.includes('error_description=')) &&
      !url.includes('accounts.google.com') &&
      !url.includes('/auth/v1/authorize');

    if (isCherryScheme || hasCallbackTokens) {
      setExchanging(true);
      void completeOAuthCallbackUrl(url).finally(() => {
        setExchanging(false);
      });
      return false;
    }
    return true;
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
              height: Math.min(SCREEN_HEIGHT * 0.88, 760),
              paddingBottom: Math.max(insets.bottom, 12),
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
                  <Text style={styles.secureText}>In-app encrypted Cherry sign-in</Text>
                </View>
              </View>
            </View>

            <View style={styles.headerActions}>
              {mode === 'google' && (
                <Pressable
                  onPress={() => {
                    setWebLoading(true);
                    webViewRef.current?.reload?.();
                  }}
                  style={styles.iconBtn}
                  accessibilityLabel="Reload sign in"
                >
                  <RefreshCw size={15} color={C.muted} />
                </Pressable>
              )}
              <Pressable onPress={handleClose} style={styles.iconBtn} accessibilityLabel="Close sign in">
                <X size={17} color={C.ink} />
              </Pressable>
            </View>
          </View>

          {/* Segmented Switcher: Google WebView vs Email */}
          <View style={styles.segmentWrap}>
            <Pressable
              onPress={() => setMode('google')}
              style={[styles.segmentBtn, mode === 'google' && styles.segmentBtnActive]}
            >
              <GoogleGIcon size={14} />
              <Text style={[styles.segmentText, mode === 'google' && styles.segmentTextActive]}>
                Google Account
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setMode('email')}
              style={[styles.segmentBtn, mode === 'email' && styles.segmentBtnActive]}
            >
              <Mail size={14} color={mode === 'email' ? C.white : C.muted} />
              <Text style={[styles.segmentText, mode === 'email' && styles.segmentTextActive]}>
                Email &amp; Password
              </Text>
            </Pressable>
          </View>

          {/* Content Body */}
          {mode === 'google' ? (
            <View style={styles.webviewContainer}>
              <AuthWebView
                ref={webViewRef}
                source={{ uri: googleOAuthSheetUrl }}
                userAgent={CLEAN_MOBILE_USER_AGENT}
                sharedCookiesEnabled
                thirdPartyCookiesEnabled
                javaScriptEnabled
                domStorageEnabled
                incognito={false}
                setSupportMultipleWindows={false}
                onLoadStart={() => setWebLoading(true)}
                onLoadEnd={() => setWebLoading(false)}
                onShouldStartLoadWithRequest={(req: { url: string }) => maybeHandleUrl(req.url)}
                onNavigationStateChange={(nav: WebViewNavigation) => {
                  maybeHandleUrl(nav.url);
                }}
                style={styles.webview}
              />

              {(webLoading || exchanging) && (
                <View style={styles.webLoaderOverlay}>
                  <ActivityIndicator size="large" color={C.roseBright} />
                  <Text style={styles.webLoaderText}>
                    {exchanging ? 'Completing your Cherry sign-in…' : 'Connecting securely to Google…'}
                  </Text>
                </View>
              )}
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
                  Authentication completes inside Cherry without leaving the app.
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
    height: 36,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  segmentBtnActive: {
    backgroundColor: '#351923',
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B5362',
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  webviewContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    position: 'relative',
  },
  webview: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  webLoaderOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  webLoaderText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#351923',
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
