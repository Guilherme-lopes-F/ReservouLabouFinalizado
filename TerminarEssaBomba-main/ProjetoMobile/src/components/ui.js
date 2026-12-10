import React, { createContext, useContext } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import BrandLogo from "./BrandLogo";

const tabs = [
  ["Home", "Início"],
  ["NovaReservaLaboratorio", "Reservar"],
  ["Reservas", "Minhas"],
  ["Perfil", "Perfil"],
];

const adminTabs = [
  ["AdminHome", "Painel"],
  ["AdminCreate", "Criar"],
  ["AdminManage", "Editar"],
  ["AdminReports", "Relatórios"],
  ["Perfil", "Perfil"],
];

export const NavigationRoleContext = createContext(false);

export function ScreenLayout({ title, children, footer, onBack, activeTab, onNavigateTab, showTabs = true, brandPlacement = "left" }) {
  const { height } = useWindowDimensions();
  const isAdmin = useContext(NavigationRoleContext);
  const navigationTabs = isAdmin ? adminTabs : tabs;
  return (
    <SafeAreaView style={[styles.safe, { height }]}>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          {onBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Voltar"
              hitSlop={8}
              onPress={onBack}
              style={styles.back}
            >
              <Text style={styles.backText}>‹</Text>
            </Pressable>
          ) : null}
          <View style={[styles.brandWrap, brandPlacement === "center" && styles.brandCentered]}>
            <BrandLogo placement={brandPlacement} />
            <Text style={[styles.title, brandPlacement === "center" && styles.titleCentered]}>{title}</Text>
          </View>
        </View>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
      {showTabs ? (
        <View style={styles.tabBar}>
          {navigationTabs.map(([name, label]) => (
            <Pressable key={name} onPress={() => onNavigateTab && onNavigateTab(name)} style={styles.tab}>
              <Text style={[styles.tabText, activeTab === name && styles.tabActive]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </SafeAreaView>
  );
}

export function Button({ title, onPress, secondary = false, disabled = false }) {
  return (
    <Pressable disabled={disabled} onPress={onPress} style={[styles.button, secondary && styles.buttonSecondary, disabled && styles.buttonDisabled]}>
      <Text style={[styles.buttonText, secondary && styles.buttonSecondaryText]}>{title}</Text>
    </Pressable>
  );
}

export function Field({ label, value, onChangeText, placeholder, keyboardType, secureTextEntry, multiline = false }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        keyboardType={keyboardType}
        secureTextEntry={secureTextEntry}
        multiline={multiline}
        style={[styles.input, multiline && styles.multiline]}
        placeholderTextColor="#87909b"
      />
    </View>
  );
}

export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Accordion({ step, title, summary, expanded, onPress, children }) {
  return (
    <View style={styles.accordion}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={onPress}
        style={styles.accordionHeader}
      >
        <View style={styles.accordionHeading}>
          <Text style={styles.accordionStep}>{step}</Text>
          <View style={styles.accordionTitleWrap}>
            <Text style={styles.accordionTitle}>{title}</Text>
            {summary ? <Text style={styles.accordionSummary}>{summary}</Text> : null}
          </View>
        </View>
        <Text style={styles.accordionIcon}>{expanded ? "−" : "+"}</Text>
      </Pressable>
      {expanded ? <View style={styles.accordionBody}>{children}</View> : null}
    </View>
  );
}

export function Message({ children, error = false }) {
  if (!children) return null;
  return <Text style={[styles.message, error && styles.messageError]}>{children}</Text>;
}

export function SectionTitle({ children }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

export function LoadingLabel({ children = "Carregando..." }) {
  return <Text style={styles.muted}>{children}</Text>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, width: "100%", backgroundColor: "#f7f7f7" },
  scroll: { flex: 1, minHeight: 0 },
  header: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, backgroundColor: "#ffffff", borderBottomWidth: 1, borderBottomColor: "#dddddd" },
  headerRow: { flexDirection: "row", alignItems: "center" },
  back: { width: 48, height: 48, marginTop: 8, alignItems: "center", justifyContent: "center", borderRadius: 6, backgroundColor: "#f1f1f1" },
  backText: { color: "#333333", fontSize: 40, lineHeight: 44 },
  brandWrap: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  brandCentered: { flexDirection: "column", alignItems: "center", gap: 0 },
  title: { flexShrink: 1, color: "#222222", fontSize: 20, fontWeight: "600" },
  titleCentered: { marginTop: 4, textAlign: "center" },
  content: { padding: 16, paddingBottom: 24, gap: 12 },
  tabBar: { flexDirection: "row", justifyContent: "space-around", paddingTop: 8, paddingBottom: 8, borderTopWidth: 1, borderTopColor: "#dddddd", backgroundColor: "#ffffff" },
  footer: { paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: 1, borderTopColor: "#dddddd", backgroundColor: "#ffffff" },
  tab: { paddingVertical: 5, paddingHorizontal: 4 },
  tabText: { color: "#666666", fontSize: 12, fontWeight: "500" },
  tabActive: { color: "#3679a6", fontWeight: "700" },
  button: { minHeight: 44, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 5, alignItems: "center", justifyContent: "center", backgroundColor: "#3679a6" },
  buttonText: { color: "#ffffff", fontSize: 14, fontWeight: "600" },
  buttonSecondary: { backgroundColor: "#f1f1f1", borderWidth: 1, borderColor: "#cccccc" },
  buttonSecondaryText: { color: "#333333" },
  buttonDisabled: { opacity: 0.55 },
  field: { gap: 6 },
  fieldLabel: { color: "#333333", fontSize: 13, fontWeight: "600" },
  input: { minHeight: 44, paddingHorizontal: 11, paddingVertical: 9, borderRadius: 4, borderWidth: 1, borderColor: "#bdbdbd", color: "#222222", backgroundColor: "#ffffff", fontSize: 14 },
  multiline: { minHeight: 90, textAlignVertical: "top" },
  card: { padding: 12, gap: 8, borderRadius: 5, borderWidth: 1, borderColor: "#d0d0d0", backgroundColor: "#ffffff" },
  accordion: { borderWidth: 1, borderColor: "#d0d0d0", borderRadius: 5, backgroundColor: "#ffffff", overflow: "hidden" },
  accordionHeader: { minHeight: 64, paddingHorizontal: 13, paddingVertical: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  accordionHeading: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  accordionStep: { width: 28, height: 28, lineHeight: 28, overflow: "hidden", borderRadius: 14, backgroundColor: "#e6eef3", color: "#2f6385", fontSize: 13, fontWeight: "700", textAlign: "center" },
  accordionTitleWrap: { flex: 1, gap: 3 },
  accordionTitle: { color: "#222222", fontSize: 15, fontWeight: "600" },
  accordionSummary: { color: "#666666", fontSize: 12, lineHeight: 17 },
  accordionIcon: { width: 24, color: "#3679a6", fontSize: 23, fontWeight: "500", textAlign: "center" },
  accordionBody: { padding: 12, gap: 12, borderTopWidth: 1, borderTopColor: "#e1e1e1" },
  message: { color: "#3e6b57", fontSize: 14, lineHeight: 20, paddingVertical: 2 },
  messageError: { color: "#a14343" },
  sectionTitle: { marginTop: 4, color: "#333333", fontSize: 16, fontWeight: "600" },
  muted: { color: "#666666", fontSize: 14, lineHeight: 20 },
});





