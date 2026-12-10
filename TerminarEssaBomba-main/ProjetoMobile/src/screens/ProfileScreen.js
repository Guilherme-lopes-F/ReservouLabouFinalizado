import React from "react";
import { Text, View } from "react-native";
import { Button, Card, ScreenLayout } from "../components/ui";

export default function ProfileScreen({ user, navigateTab, onBack, onLogout }) {
  return (
    <ScreenLayout title="Perfil" activeTab="Perfil" onNavigateTab={navigateTab} onBack={onBack}>
      <Card>
        <Text style={{ color: "#71808a" }}>Conta conectada</Text>
        <Text style={{ color: "#333333", fontSize: 18, fontWeight: "700" }}>{user?.Login || "Usuário"}</Text>
        <Text style={{ color: "#71808a" }}>{user?.StatusADM ? "Administrador" : "Usuário"}</Text>
      </Card>
      <Button title="Sair da conta" onPress={onLogout} secondary />
    </ScreenLayout>
  );
}
