import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Pressable,
  Modal,
  FlatList,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "./Colors";

interface Option {
  label: string;
  value: string;
}

interface CustomPickerProps {
  options: Option[];
  selectedValue: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  /** Opcional: desabilita a abertura do seletor (ex.: depende de outro campo). */
  disabled?: boolean;
  /** Opcional: destaca a borda em vermelho (erro de validação). */
  hasError?: boolean;
}

export const CustomPicker: React.FC<CustomPickerProps> = ({
  options,
  selectedValue,
  onValueChange,
  placeholder = "Selecione uma opção...",
  disabled = false,
  hasError = false,
}) => {
  const [modalVisible, setModalVisible] = useState(false);
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();

  // Dimensões em px evitam colapso de porcentagem no Modal (Android/Fabric) quando o pai tem altura automática.
  const sheetMaxHeight = windowHeight > 0 ? Math.round(windowHeight * 0.75) : 520;
  const sheetMinHeight = Math.min(
    Math.max(280, Math.round(windowHeight * 0.35)),
    sheetMaxHeight
  );
  const sheetBottomPadding = insets.bottom + 20;

  const visibleOptions = options.filter((opt) => opt.value !== "");

  const selectedLabel =
    options.find((option) => option.value === selectedValue)?.label ||
    placeholder;

  const renderOption = ({ item }: { item: Option }) => {
    const isSelected = item.value === selectedValue;

    return (
      <TouchableOpacity
        style={[styles.option, isSelected && styles.optionSelected]}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityState={{ selected: isSelected }}
        onPress={() => {
          onValueChange(item.value);
          setModalVisible(false);
        }}
      >
        <Text
          style={[styles.optionText, isSelected && styles.optionTextSelected]}
          numberOfLines={2}
        >
          {item.label}
        </Text>
        {isSelected ? (
          <Ionicons
            name="checkmark-circle"
            size={22}
            color={colors.secondary}
            style={styles.optionCheckIcon}
          />
        ) : null}
      </TouchableOpacity>
    );
  };

  return (
    <>
      <TouchableOpacity
        style={[
          styles.pickerButton,
          hasError && styles.pickerButtonError,
          disabled && styles.pickerButtonDisabled,
        ]}
        disabled={disabled}
        onPress={() => setModalVisible(true)}
      >
        <Text style={styles.pickerButtonText} numberOfLines={1}>
          {selectedLabel}
        </Text>
        <Ionicons name="chevron-down" size={20} color={colors.textPrimary} />
      </TouchableOpacity>

      <Modal
        animationType="slide"
        transparent={true}
        statusBarTranslucent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setModalVisible(false)}
            accessibilityLabel="Fechar seletor"
          />

          <View
            style={[
              styles.modalContent,
              {
                minHeight: sheetMinHeight,
                maxHeight: sheetMaxHeight,
                paddingBottom: sheetBottomPadding,
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} numberOfLines={2}>
                {placeholder}
              </Text>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityLabel="Fechar"
              >
                <Ionicons
                  name="close-circle"
                  size={30}
                  color={colors.secondary}
                />
              </TouchableOpacity>
            </View>

            <FlatList
              data={visibleOptions}
              renderItem={renderOption}
              keyExtractor={(item, index) => `${item.value}-${index}`}
              style={styles.optionsList}
              contentContainerStyle={[
                styles.optionsListContent,
                visibleOptions.length === 0 && styles.optionsListEmpty,
              ]}
              showsVerticalScrollIndicator={true}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Ionicons
                    name="list-outline"
                    size={28}
                    color={colors.textSecondary}
                  />
                  <Text style={styles.emptyText}>Nenhuma opção disponível.</Text>
                </View>
              }
            />
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  pickerButton: {
    backgroundColor: colors.white,
    borderRadius: 8,
    paddingHorizontal: 15,
    height: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  pickerButtonText: {
    fontSize: 16,
    color: colors.textPrimary,
    flex: 1, // Garante que o texto não empurre o ícone para fora
  },
  pickerButtonError: {
    borderWidth: 2,
    borderColor: colors.danger,
  },
  pickerButtonDisabled: {
    opacity: 0.55,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  modalContent: {
    width: "100%",
    backgroundColor: colors.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 20,
    overflow: "hidden",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8e0",
    paddingBottom: 12,
    marginBottom: 8,
  },
  modalTitle: {
    flex: 1,
    marginRight: 12,
    fontSize: 18,
    fontWeight: "bold",
    color: colors.textPrimary,
  },
  optionsList: {
    flexGrow: 1,
    flexShrink: 1,
  },
  optionsListContent: {
    flexGrow: 1,
    paddingTop: 4,
    paddingBottom: 8,
  },
  optionsListEmpty: {
    justifyContent: "center",
    alignItems: "center",
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 15,
    paddingHorizontal: 14,
    marginVertical: 3,
    borderRadius: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#e6ece4",
  },
  optionSelected: {
    backgroundColor: "rgba(75, 121, 64, 0.14)",
    borderBottomColor: "transparent",
  },
  optionText: {
    flex: 1,
    fontSize: 17,
    color: colors.textPrimary,
  },
  optionTextSelected: {
    fontWeight: "bold",
    color: colors.primary,
  },
  optionCheckIcon: {
    marginLeft: 10,
  },
  emptyContainer: {
    paddingVertical: 32,
    alignItems: "center",
    gap: 8,
  },
  emptyText: {
    fontSize: 15,
    color: colors.textSecondary,
  },
});
