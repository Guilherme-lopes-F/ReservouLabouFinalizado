import React from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

export default function LoadingScreen() {
  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#3679a6" />
      <Text style={styles.label}>Abrindo o ReservouLabou...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: "#ffffff" },
  label: { color: "#666666", fontSize: 14 },
});
