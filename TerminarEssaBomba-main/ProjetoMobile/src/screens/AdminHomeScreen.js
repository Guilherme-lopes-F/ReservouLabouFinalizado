import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Card, ScreenLayout } from "../components/ui";

const adminOptions = [
  {
    title: "Criar reservas e repor estoque",
    description: "Cadastre laboratórios e equipamentos ou atualize as quantidades em estoque.",
  },
  {
    title: "Editar laboratórios e equipamentos",
    description: "Altere horários, dias e nomes, ou corrija e remova itens cadastrados.",
  },
  {
    title: "Relatórios dos usuários",
    description: "Consulte os relatórios enviados por todos os usuários.",
  },
];

export default function AdminHomeScreen({ user, navigate, navigateTab }) {
  return (
    <ScreenLayout title="Painel do administrador" activeTab="AdminHome" onNavigateTab={navigateTab}>
      <Text style={{ color: "#304352", fontSize: 16 }}>
        Olá, {user?.Login || "administrador"}.
      </Text>
      <Text style={{ color: "#71808a", lineHeight: 21 }}>
        Escolha uma das áreas administrativas.
      </Text>
      <ScrollView
        horizontal
        nestedScrollEnabled
        directionalLockEnabled
        snapToInterval={242}
        decelerationRate="fast"
        showsHorizontalScrollIndicator
        style={{ width: "100%", height: 190, flexGrow: 0, flexShrink: 0 }}
        contentContainerStyle={{ gap: 12, paddingRight: 16 }}
      >
        {adminOptions.map((option, index) => (
          <Pressable
            key={option.title}
            accessibilityRole="button"
            onPress={() => navigate(["AdminCreate", "AdminManage", "AdminReports"][index])}
            style={{ width: 230 }}
          >
            <Card style={{ minHeight: 168, justifyContent: "space-between" }}>
              <Text style={{ color: "#304352", fontSize: 16, fontWeight: "700" }}>{option.title}</Text>
              <Text style={{ color: "#71808a", lineHeight: 21 }}>{option.description}</Text>
            </Card>
          </Pressable>
        ))}
      </ScrollView>
    </ScreenLayout>
  );
}
