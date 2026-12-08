// src/pages/Plantio/components/StatusStepper.tsx
// Stepper horizontal do ciclo do plantio: Planejado → Executado → Em monitoramento → Concluído.

import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { StatusPlantio } from "../../../screens/Types";
import { palette } from "../../../theme/tokens";
import { STATUS_META, STATUS_ORDER } from "../plantioUtils";

type Props = {
  status: StatusPlantio;
  /** Quando informado, os passos ficam tocáveis (PATCH /plantio/:id/status). */
  onSelect?: (status: StatusPlantio) => void;
  disabled?: boolean;
};

export default function StatusStepper({ status, onSelect, disabled }: Props) {
  const currentIndex = STATUS_ORDER.indexOf(status);

  return (
    <View style={styles.row}>
      {STATUS_ORDER.map((step, index) => {
        const done = index < currentIndex;
        const active = index === currentIndex;
        const reached = done || active;
        const isLast = index === STATUS_ORDER.length - 1;

        return (
          <React.Fragment key={step}>
            <TouchableOpacity
              style={styles.step}
              activeOpacity={0.7}
              disabled={!onSelect || disabled || active}
              onPress={() => onSelect?.(step)}
              accessibilityRole="button"
              accessibilityLabel={`Status ${STATUS_META[step].label}`}
              accessibilityState={{ selected: active }}
            >
              <View
                style={[
                  styles.dot,
                  reached && styles.dotReached,
                  active && styles.dotActive,
                ]}
              >
                {done ? (
                  <Ionicons name="checkmark" size={14} color={palette.primaryForeground} />
                ) : (
                  <Text style={[styles.dotText, reached && styles.dotTextReached]}>{index + 1}</Text>
                )}
              </View>
              <Text
                style={[styles.label, active && styles.labelActive]}
                numberOfLines={2}
              >
                {STATUS_META[step].label}
              </Text>
            </TouchableOpacity>
            {!isLast && (
              <View style={[styles.connector, index < currentIndex && styles.connectorReached]} />
            )}
          </React.Fragment>
        );
      })}
    </View>
  );
}

const DOT = 28;

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start" },
  step: { width: 68, alignItems: "center" },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    backgroundColor: palette.muted,
    borderWidth: 2,
    borderColor: palette.border,
    alignItems: "center",
    justifyContent: "center",
  },
  dotReached: { backgroundColor: palette.primary, borderColor: palette.primary },
  dotActive: { borderColor: palette.accent, borderWidth: 3 },
  dotText: { fontSize: 12, fontWeight: "700", color: palette.mutedForeground },
  dotTextReached: { color: palette.primaryForeground },
  label: {
    fontSize: 11,
    color: palette.mutedForeground,
    textAlign: "center",
    marginTop: 6,
    fontWeight: "500",
  },
  labelActive: { color: palette.foreground, fontWeight: "700" },
  connector: {
    flex: 1,
    height: 2,
    backgroundColor: palette.border,
    marginTop: DOT / 2 - 1,
    marginHorizontal: -14,
  },
  connectorReached: { backgroundColor: palette.primary },
});

