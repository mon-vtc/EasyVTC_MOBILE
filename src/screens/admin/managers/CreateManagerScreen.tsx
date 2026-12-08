import React, { useRef, useState } from 'react';
import {
  View, Text, TextInput, ScrollView, StyleSheet,
  TouchableOpacity, Alert, Platform, KeyboardAvoidingView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../../store/auth.store';
import { useManagersStore } from '../../../store/managers.store';
import { useBottomInset } from '../../../hooks/useSafeAreaPadding';
import { AppHeader } from '../../../components/common/AppHeader';
import { AppButton } from '../../../components/common/AppButton';
import { Colors, Spacing, Radius, Fonts } from '../../../theme/colors';

const PHONE_RE = /^\+?[0-9](?:[\s.\-]?[0-9]){6,14}$/;

const PRIORITY_OPTIONS = [
  { value: 1, label: 'Standard' },
  { value: 2, label: 'Prioritaire' },
  { value: 3, label: 'Haute priorité' },
];

export default function CreateManagerScreen() {
  const navigation = useNavigation();
  const accessToken = useAuthStore(s => s.accessToken);
  const createManager = useManagersStore(s => s.createManager);
  const bottomPadding = useBottomInset(Spacing.xl);

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    coverageZone: '',
  });
  const [priorityLevel, setPriorityLevel] = useState<number | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);

  const lastNameRef = useRef<TextInput>(null);
  const emailRef = useRef<TextInput>(null);
  const phoneRef = useRef<TextInput>(null);
  const zoneRef = useRef<TextInput>(null);

  const updateField = (key: keyof typeof form) => (value: string) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!form.firstName.trim()) e.firstName = 'Le prénom est requis';
    if (!form.lastName.trim()) e.lastName = 'Le nom est requis';
    if (!form.email.trim()) {
      e.email = "L'email est requis";
    } else if (!/\S+@\S+\.\S+/.test(form.email)) {
      e.email = "L'email est invalide";
    }
    if (!form.phone.trim()) {
      e.phone = 'Le téléphone est requis';
    } else if (!PHONE_RE.test(form.phone.trim())) {
      e.phone = 'Numéro invalide (ex : +33612345678)';
    }
    if (form.coverageZone.trim() && form.coverageZone.trim().length < 2) {
      e.coverageZone = 'Min. 2 caractères';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleCreate = async () => {
    if (!validate()) return;
    setIsSaving(true);
    try {
      const phone = form.phone.trim().replace(/[\s.\-]/g, '');
      const created = await createManager(accessToken!, {
        first_name: form.firstName.trim(),
        last_name: form.lastName.trim(),
        email: form.email.trim(),
        phone,
        ...(form.coverageZone.trim() ? { coverage_zone: form.coverageZone.trim() } : {}),
        ...(priorityLevel !== null ? { priority_level: priorityLevel } : {}),
      });
      if (created) {
        Alert.alert(
          'Succès',
          `Le gestionnaire ${created.first_name} a été créé.\nUn email avec ses identifiants lui a été envoyé.`,
        );
        navigation.goBack();
      }
    } catch (err: any) {
      Alert.alert('Erreur', err.message || 'Une erreur est survenue');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <AppHeader left="back" title="Nouveau gestionnaire" />

      <KeyboardAvoidingView
        style={styles.scroll}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* ── Identité ── */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="person-outline" size={18} color={Colors.bordeauxLight} />
            <Text style={styles.cardTitle}>Identité</Text>
          </View>

          <Field
            label="Prénom *"
            placeholder="Marie"
            value={form.firstName}
            onChangeText={updateField('firstName')}
            error={errors.firstName}
            autoCapitalize="words"
            returnKeyType="next"
            onSubmitEditing={() => lastNameRef.current?.focus()}
            blurOnSubmit={false}
          />
          <Field
            ref={lastNameRef}
            label="Nom *"
            placeholder="Dubois"
            value={form.lastName}
            onChangeText={updateField('lastName')}
            error={errors.lastName}
            autoCapitalize="words"
            returnKeyType="next"
            onSubmitEditing={() => emailRef.current?.focus()}
            blurOnSubmit={false}
          />
          <Field
            ref={emailRef}
            label="Email *"
            placeholder="marie.dubois@easyvtc.fr"
            value={form.email}
            onChangeText={updateField('email')}
            error={errors.email}
            keyboardType="email-address"
            autoCapitalize="none"
            returnKeyType="next"
            onSubmitEditing={() => phoneRef.current?.focus()}
            blurOnSubmit={false}
          />
          <Field
            ref={phoneRef}
            label="Téléphone *"
            placeholder="+33612345678"
            value={form.phone}
            onChangeText={updateField('phone')}
            error={errors.phone}
            keyboardType="phone-pad"
            returnKeyType="next"
            onSubmitEditing={() => zoneRef.current?.focus()}
            blurOnSubmit={false}
          />
        </View>

        {/* ── Périmètre ── */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="map-outline" size={18} color={Colors.bordeauxLight} />
            <Text style={styles.cardTitle}>Périmètre d'action</Text>
          </View>

          <Field
            ref={zoneRef}
            label="Zone de couverture"
            placeholder="Ex : Île-de-France"
            value={form.coverageZone}
            onChangeText={updateField('coverageZone')}
            error={errors.coverageZone}
            autoCapitalize="words"
            returnKeyType="done"
          />

          <Text style={styles.fieldLabel}>Niveau de priorité</Text>
          <View style={styles.priorityRow}>
            {PRIORITY_OPTIONS.map(opt => {
              const selected = priorityLevel === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.priorityChip, selected && styles.priorityChipActive]}
                  onPress={() => setPriorityLevel(selected ? null : opt.value)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.priorityText, selected && styles.priorityTextActive]}>
                    {opt.value} — {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <Text style={styles.hint}>
          Le mot de passe temporaire est généré automatiquement et envoyé par email.
        </Text>

        <AppButton
          label="Créer le gestionnaire"
          onPress={handleCreate}
          loading={isSaving}
          style={styles.submitBtn}
        />
      </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/* ── Composant Field inline — aucun hook externe, zéro re-render parasite ── */
interface FieldProps {
  label: string;
  placeholder?: string;
  value: string;
  onChangeText: (t: string) => void;
  error?: string;
  keyboardType?: 'default' | 'email-address' | 'phone-pad';
  autoCapitalize?: 'none' | 'sentences' | 'words';
  returnKeyType?: 'next' | 'done';
  onSubmitEditing?: () => void;
  blurOnSubmit?: boolean;
}

const Field = React.forwardRef<TextInput, FieldProps>(
  ({ label, placeholder, value, onChangeText, error, ...rest }, ref) => (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        ref={ref}
        style={[styles.input, !!error && styles.inputError]}
        placeholder={placeholder}
        placeholderTextColor={Colors.textMuted}
        value={value}
        onChangeText={onChangeText}
        autoCorrect={false}
        {...rest}
      />
      {!!error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  ),
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { flex: 1 },
  content: { padding: Spacing.md, gap: Spacing.md },

  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  cardTitle: {
    fontSize: Fonts.size.md,
    fontFamily: Fonts.bold,
    fontWeight: '700',
    color: Colors.bordeauxDark,
  },

  fieldWrap: { marginBottom: 4 },
  fieldLabel: {
    fontSize: Fonts.size.sm,
    fontFamily: Fonts.semibold,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  input: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    minHeight: 50,
    paddingHorizontal: Spacing.md,
    paddingVertical: Platform.OS === 'ios' ? 14 : 10,
    fontSize: Fonts.size.md,
    color: Colors.textPrimary,
  },
  inputError: { borderColor: Colors.error },
  errorText: {
    color: Colors.error,
    fontSize: Fonts.size.xs,
    marginTop: 4,
    marginLeft: 4,
  },

  priorityRow: { gap: Spacing.xs },
  priorityChip: {
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  priorityChipActive: {
    borderColor: Colors.bordeaux,
    backgroundColor: Colors.overlayLight,
  },
  priorityText: {
    fontSize: Fonts.size.sm,
    fontFamily: Fonts.medium,
    fontWeight: '500',
    color: Colors.textSecondary,
  },
  priorityTextActive: {
    color: Colors.bordeaux,
    fontFamily: Fonts.bold,
    fontWeight: '700',
  },

  hint: {
    fontSize: Fonts.size.xs,
    color: Colors.textMuted,
    textAlign: 'center',
    paddingHorizontal: Spacing.md,
  },
  submitBtn: { marginTop: Spacing.xs },
});
