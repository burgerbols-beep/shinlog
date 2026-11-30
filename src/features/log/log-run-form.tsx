import DateTimePicker from '@react-native-community/datetimepicker';
import { useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { RunRepository } from '@/data';
import type { Run } from '@/domain/types';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

import { draftToNewRun, EMPTY_DRAFT, type DraftErrors, type RunDraft } from './draft';
import { PainScale } from './pain-scale';

type Props = {
  repository: Pick<RunRepository, 'create'>;
  /** The clock. Tests pass a fixed one. */
  now?: () => Date;
};

const ERROR_COLOR = { light: '#B3261E', dark: '#F2B8B5' };

function formatTime(date: Date): string {
  return date.toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Logs a run with the pain during it. Only the pain is needed: tap a rating, then
 * Save. The end time is the moment of saving unless another one is picked.
 */
export function LogRunForm({ repository, now = () => new Date() }: Props) {
  const theme = useTheme();
  const errorColor = ERROR_COLOR[useColorScheme() === 'dark' ? 'dark' : 'light'];

  const [draft, setDraft] = useState<RunDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<Run | null>(null);

  // Set at once on the first tap, so a fast second tap cannot save the run twice
  // before React has re-rendered the button as disabled.
  const savingNow = useRef(false);

  const update = (changes: Partial<RunDraft>) => {
    setDraft((current) => ({ ...current, ...changes }));
    setSaved(null);
    // An error belongs to the value it was about. Once that value changes, it goes.
    setErrors((current) => {
      const next = { ...current };
      for (const field of Object.keys(changes)) delete next[field as keyof DraftErrors];
      return next;
    });
  };

  const save = async () => {
    if (savingNow.current) return;
    const result = draftToNewRun(draft, now());
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }

    savingNow.current = true;
    setErrors({});
    setSaveError(null);
    setSaving(true);
    try {
      const run = await repository.create(result.run);
      setSaved(run);
      setDraft(EMPTY_DRAFT);
      AccessibilityInfo.announceForAccessibility(`Run saved with pain ${run.painDuring}`);
    } catch (error) {
      console.error('Could not save the run', error);
      setSaveError('The run was not saved. Try again.');
    } finally {
      savingNow.current = false;
      setSaving(false);
    }
  };

  const inputStyle = [
    styles.input,
    { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected },
  ];
  const canSave = draft.painDuring !== null && !saving;

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets>
        <ThemedText type="subtitle" accessibilityRole="header">
          Log run
        </ThemedText>

        {saved && (
          <View
            accessibilityRole="summary"
            style={[styles.receipt, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="smallBold">Run saved</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Pain {saved.painDuring} during the run, ended {formatTime(new Date(saved.endedAt))}.
            </ThemedText>
          </View>
        )}

        <View style={styles.section}>
          <ThemedText type="smallBold">How much did your shins hurt during the run?</ThemedText>
          <PainScale
            label="Pain during the run, from 0 to 10"
            value={draft.painDuring}
            onChange={(painDuring) => update({ painDuring })}
          />
          <FieldError message={errors.painDuring} color={errorColor} />
        </View>

        <View style={styles.section}>
          <ThemedText type="smallBold">End time</ThemedText>
          {draft.endedAt === null ? (
            <View style={styles.row}>
              <ThemedText>Now</ThemedText>
              <LinkButton
                label="Change"
                accessibilityLabel="Change end time"
                onPress={() => update({ endedAt: now() })}
              />
            </View>
          ) : (
            <View style={styles.row}>
              {Platform.OS === 'web' ? (
                <ThemedText>{formatTime(draft.endedAt)}</ThemedText>
              ) : (
                <DateTimePicker
                  value={draft.endedAt}
                  mode="datetime"
                  display="compact"
                  maximumDate={now()}
                  onValueChange={(_event, date) => update({ endedAt: date })}
                  accessibilityLabel="End time"
                />
              )}
              <LinkButton label="Use now" onPress={() => update({ endedAt: null })} />
            </View>
          )}
          <FieldError message={errors.endedAt} color={errorColor} />
        </View>

        <View style={styles.section}>
          <ThemedText type="smallBold">Optional</ThemedText>

          <ThemedText type="small" themeColor="textSecondary">
            Distance (km)
          </ThemedText>
          <TextInput
            accessibilityLabel="Distance in kilometres"
            value={draft.distance}
            onChangeText={(distance) => update({ distance })}
            placeholder="7,5"
            placeholderTextColor={theme.textSecondary}
            keyboardType="decimal-pad"
            style={inputStyle}
          />
          <FieldError message={errors.distance} color={errorColor} />

          <ThemedText type="small" themeColor="textSecondary">
            Duration
          </ThemedText>
          <TextInput
            accessibilityLabel="Duration, in minutes or as hours, minutes and seconds"
            value={draft.duration}
            onChangeText={(duration) => update({ duration })}
            placeholder="45 or 45:30 or 1:05:30"
            placeholderTextColor={theme.textSecondary}
            keyboardType="numbers-and-punctuation"
            style={inputStyle}
          />
          <FieldError message={errors.duration} color={errorColor} />

          <ThemedText type="small" themeColor="textSecondary">
            Note
          </ThemedText>
          <TextInput
            accessibilityLabel="Note"
            value={draft.note}
            onChangeText={(note) => update({ note })}
            placeholder="Surface, shoes, how it felt"
            placeholderTextColor={theme.textSecondary}
            multiline
            style={[inputStyle, styles.note]}
          />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save run"
          accessibilityState={{ disabled: !canSave, busy: saving }}
          disabled={!canSave}
          onPress={save}
          style={({ pressed }) => [
            styles.save,
            { backgroundColor: theme.text, opacity: canSave ? (pressed ? 0.7 : 1) : 0.35 },
          ]}>
          <ThemedText style={[styles.saveText, { color: theme.background }]}>
            {saving ? 'Saving…' : 'Save run'}
          </ThemedText>
        </Pressable>
        <FieldError message={saveError ?? undefined} color={errorColor} />
      </ScrollView>
    </SafeAreaView>
  );
}

function FieldError({ message, color }: { message?: string; color: string }) {
  if (!message) return null;
  return (
    <ThemedText type="small" accessibilityRole="alert" style={{ color }}>
      {message}
    </ThemedText>
  );
}

function LinkButton({
  label,
  accessibilityLabel,
  onPress,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      hitSlop={Spacing.two}
      style={({ pressed }) => pressed && styles.pressed}>
      <ThemedText type="linkPrimary">{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: Spacing.four,
    gap: Spacing.four,
    paddingBottom: Spacing.six,
  },
  section: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  receipt: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.one,
  },
  input: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 16,
    minHeight: 44,
  },
  note: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  save: {
    minHeight: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: {
    fontSize: 18,
    fontWeight: 700,
  },
  pressed: {
    opacity: 0.6,
  },
});
