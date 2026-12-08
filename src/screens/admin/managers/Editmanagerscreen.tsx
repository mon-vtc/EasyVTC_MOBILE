import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, ScrollView, StyleSheet, TouchableOpacity,
  ActivityIndicator, Image, Alert, Platform, KeyboardAvoidingView,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../../store/auth.store';
import { useManagersStore } from '../../../store/managers.store';
import { useBottomInset } from '../../../hooks/useSafeAreaPadding';
import { AppHeader } from '../../../components/common/AppHeader';
import { AppButton } from '../../../components/common/AppButton';
import { Colors, Spacing, Radius, Fonts } from '../../../theme/colors';
import type { UserProfile } from '../../../types';
import ChangeStatusModal from '../../../components/common/ChangeStatusModal';

const PHONE_RE = /^\+?[0-9](?:[\s.\-]?[0-9]){6,14}$/;

const PRIORITY_OPTIONS = [
  { value: 1, label: 'Standard' },
  { value: 2, label: 'Prioritaire' },
  { value: 3, label: 'Haute priorité' },
];

export default function EditManagerScreen() {
  const navigation = useNavigation();
  const route = useRoute<any>();
  const { managerId } = route.params as { managerId: string };

  const accessToken = useAuthStore(s => s.accessToken);
  const storeFetch = useManagersStore(s => s.fetchManagerById);
  const storeUpdate = useManagersStore(s => s.updateManager);
  const storeChangeStatus = useManagersStore(s => s.changeStatus);
  const bottomPadding = useBottomInset(Spacing.xl);

  const [manager, setManager] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    coverageZone: '',
  });
  const [priorityLevel, setPriorityLevel] = useState<number | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const lastNameRef = useRef<TextInput>(null);
  const phoneRef = useRef<TextInput>(null);
  const zoneRef = useRef<TextInput>(null);

  const updateField = (key: keyof typeof form) => (value: string) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

  useEffect(() => {
    (async () => {
      try {
        const data = await storeFetch(accessToken!, managerId);
        if (data) {
          setManager(data);
          setForm({
            firstName: data.first_name,
            lastName: data.last_name,
            phone: data.phone ?? '',
            coverageZone: data.coverage_zone ?? '',
          });
          setPriorityLevel(data.priority_level ?? null);
        }
      } finally {
        setIsLoading(false);
      }
    })();
  }, [managerId]);

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!form.firstName.trim()) e.firstName = 'Le prénom est requis';
    if (!form.lastName.trim()) e.lastName = 'Le nom est requis';
    if (form.phone.trim() && !PHONE_RE.test(form.phone.trim())) {
      e.phone = 'Numéro invalide (ex : +33612345678)';
    }
    if (form.coverageZone.trim() && form.coverageZone.trim().length < 2) {
      e.coverageZone = 'Min. 2 caractères';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = async () => {
    if (!manager || !validate()) return;
    setIsSaving(true);
    try {
      const phone = form.phone.trim().replace(/[\s.\-]/g, '');
      const updated = await storeUpdate(accessToken!, manager.id, {
        first_name: form.firstName.trim(),
        last_name: form.lastName.trim(),
        ...(phone ? { phone } : {}),
        ...(form.coverageZone.trim() ? { coverage_zone: form.coverageZone.trim() } : {}),
        ...(priorityLevel !== null ? { priority_level: priorityLevel } : {}),
      });
      if (updated) setManager(updated);
      Alert.alert('Succès', 'Les informations du gestionnaire ont été mises à jour.');
      navigation.goBack();
    } catch (err: any) {
      Alert.alert('Erreur', err.message || 'Une erreur est survenue');
    } finally {
      setIsSaving(false);
    }
  };

  const handleStatusChange = async (
    newStatus: 'active' | 'inactive' | 'locked',
    reason: string,
  ) => {
    if (!manager) return;
    setIsSaving(true);
    try {
      const updated = await storeChangeStatus(accessToken!, manager.id, { status: newStatus, reason });
      if (updated) setManager(updated);
      setModalVisible(false);
      Alert.alert('Succès', 'Le statut du gestionnaire a été mis à jour.');
    } catch (err: any) {
      Alert.alert('Erreur', err.message || 'Une erreur est survenue');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.bordeaux} />
      </View>
    );
  }

  if (!manager) {
    return (
      <View style={styles.center}>
        <Ionicons name="person-outline" size={48} color={Colors.border} />
        <Text style={styles.emptyText}>Gestionnaire introuvable.</Text>
      </View>
    );
  }

  const initials = `${manager.first_name?.[0] ?? ''}${manager.last_name?.[0] ?? ''}`.toUpperCase();
  const isActive = manager.status === 'active';
  const statusLabel = isActive ? 'Actif' : manager.status === 'locked' ? 'Suspendu' : 'Inactif';
  const statusColor = isActive ? '#2E7D32' : manager.status === 'locked' ? '#C62828' : '#E65100';
  const statusBg = isActive ? '#E8F5E9' : manager.status === 'locked' ? '#f5e2e2' : '#FFF3E0';

  return (
    <View style={styles.container}>
      <AppHeader left="back" title="Modifier le gestionnaire" />

      <View style={styles.identityBanner}>
        {manager.profile_photo_url ? (
          <Image source={{ uri: manager.profile_photo_url }} style={styles.avatar} />
        ) : (
          <View style={styles.avatarFallback}>
            <Text style={styles.avatarInitials}>{initials}</Text>
          </View>
        )}
        <View>
          <Text style={styles.bannerName}>{manager.first_name} {manager.last_name}</Text>
          <Text style={styles.bannerRole}>Gestionnaire · {manager.email}</Text>
        </View>
      </View>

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
          {/* Identité */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="person-outline" size={18} color={Colors.bordeauxLight} />
              <Text style={styles.cardTitle}>Identité</Text>
            </View>
            <Field
              label="Prénom *"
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
              value={form.lastName}
              onChangeText={updateField('lastName')}
              error={errors.lastName}
              autoCapitalize="words"
              returnKeyType="next"
              onSubmitEditing={() => phoneRef.current?.focus()}
              blurOnSubmit={false}
            />
            <Field
              ref={phoneRef}
              label="Téléphone"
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

          {/* Périmètre */}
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
                    {selected && (
                      <Ionicons name="checkmark" size={16} color={Colors.bordeaux} style={{ marginLeft: 'auto' }} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Statut */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="shield-outline" size={18} color={Colors.bordeauxLight} />
              <Text style={styles.cardTitle}>Statut du compte</Text>
            </View>
            <View style={styles.statusRow}>
              <View style={[styles.statusBadge, { backgroundColor: statusBg }]}>
                <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
                <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
              </View>
              <TouchableOpacity
                style={styles.changeStatusBtn}
                onPress={() => setModalVisible(true)}
                activeOpacity={0.75}
              >
                <Ionicons name="swap-horizontal-outline" size={16} color={Colors.bordeaux} />
                <Text style={styles.changeStatusText}>Modifier</Text>
              </TouchableOpacity>
            </View>
            {manager.status_reason ? (
              <View style={styles.reasonBox}>
                <Text style={styles.reasonLabel}>Motif actuel</Text>
                <Text style={styles.reasonValue}>{manager.status_reason}</Text>
              </View>
            ) : null}
          </View>

          <AppButton
            label="Enregistrer les modifications"
            onPress={handleSave}
            loading={isSaving}
            style={styles.submitBtn}
          />
        </ScrollView>
      </KeyboardAvoidingView>

      <ChangeStatusModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onConfirm={handleStatusChange}
        currentStatus={manager.status}
        userName={`${manager.first_name} ${manager.last_name}`}
        isSaving={isSaving}
      />
    </View>
  );
}

/* ── Field inline — aucun hook externe ── */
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
      {!!error && <Text style={styles.errorTxt}>{error}</Text>}
    </View>
  ),
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: Spacing.md },
  emptyText: { fontSize: Fonts.size.md, color: Colors.textMuted },

  identityBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.bordeaux,
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.lg,
  },
  avatar: { width: 52, height: 52, borderRadius: 26 },
  avatarFallback: {
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center', alignItems: 'center',
  },
  avatarInitials: { fontSize: Fonts.size.lg, fontFamily: Fonts.bold, fontWeight: '700', color: Colors.white },
  bannerName: { fontSize: Fonts.size.lg, fontFamily: Fonts.bold, fontWeight: '700', color: Colors.white },
  bannerRole: { fontSize: Fonts.size.xs, color: Colors.beigeLight, marginTop: 2 },

  scroll: { flex: 1 },
  content: { padding: Spacing.md, gap: Spacing.md },

  card: {
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  cardTitle: { fontSize: Fonts.size.md, fontFamily: Fonts.bold, fontWeight: '700', color: Colors.bordeauxDark },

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
  errorTxt: { color: Colors.error, fontSize: Fonts.size.xs, marginTop: 4, marginLeft: 4 },

  priorityRow: { gap: Spacing.xs },
  priorityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  priorityChipActive: { borderColor: Colors.bordeaux, backgroundColor: Colors.overlayLight },
  priorityText: { fontSize: Fonts.size.sm, fontFamily: Fonts.medium, fontWeight: '500', color: Colors.textSecondary, flex: 1 },
  priorityTextActive: { color: Colors.bordeaux, fontFamily: Fonts.bold, fontWeight: '700' },

  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
  },
  statusBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: Spacing.sm, paddingVertical: 5,
    borderRadius: Radius.full,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: Fonts.size.sm, fontFamily: Fonts.semibold, fontWeight: '600' },

  changeStatusBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  changeStatusText: { fontSize: Fonts.size.sm, color: Colors.bordeaux, fontFamily: Fonts.medium, fontWeight: '500' },

  reasonBox: {
    backgroundColor: Colors.beigeLight,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    gap: 4,
  },
  reasonLabel: { fontSize: Fonts.size.xs, fontFamily: Fonts.semibold, fontWeight: '600', color: Colors.textSecondary },
  reasonValue: { fontSize: Fonts.size.sm, color: Colors.textPrimary },

  submitBtn: { marginTop: Spacing.xs },
});
