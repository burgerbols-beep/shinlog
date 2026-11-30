import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { PainRating } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';

// Two rows that fit a phone screen: 0 to 5 and 6 to 10.
const ROWS: readonly (readonly PainRating[])[] = [
  [0, 1, 2, 3, 4, 5],
  [6, 7, 8, 9, 10],
];

type Props = {
  value: PainRating | null;
  onChange: (value: PainRating) => void;
  label: string;
};

/**
 * Eleven large buttons for pain from 0 to 10, so a rating is one tap. VoiceOver reads
 * the group as radio buttons, each with its value out of 10 and whether it is chosen.
 */
export function PainScale({ value, onChange, label }: Props) {
  const theme = useTheme();

  return (
    <View>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.grid}>
        {ROWS.map((row) => (
          <View key={row[0]} style={styles.row}>
            {row.map((rating) => {
              const selected = rating === value;
              return (
                <Pressable
                  key={rating}
                  accessibilityRole="radio"
                  accessibilityLabel={`Pain ${rating} of 10`}
                  accessibilityState={{ checked: selected }}
                  onPress={() => onChange(rating)}
                  style={({ pressed }) => [
                    styles.button,
                    {
                      backgroundColor: selected ? theme.text : theme.backgroundElement,
                      borderColor: selected ? theme.text : theme.backgroundSelected,
                    },
                    pressed && styles.pressed,
                  ]}>
                  <ThemedText
                    style={[styles.number, { color: selected ? theme.background : theme.text }]}>
                    {rating}
                  </ThemedText>
                </Pressable>
              );
            })}
            {/* Keeps the buttons in the shorter row as wide as in the first. */}
            {row.length < ROWS[0].length && <View style={styles.spacer} />}
          </View>
        ))}
      </View>
      {/* The button labels already say "of 10", so VoiceOver skips these hints. */}
      <View
        style={styles.anchors}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <ThemedText type="small" themeColor="textSecondary">
          0 = no pain
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          10 = worst pain
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  button: {
    flex: 1,
    aspectRatio: 1,
    maxWidth: 64,
    minWidth: 44,
    borderRadius: 999,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: 700,
  },
  spacer: {
    flex: 1,
    maxWidth: 64,
  },
  pressed: {
    opacity: 0.6,
  },
  anchors: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing.two,
  },
});
