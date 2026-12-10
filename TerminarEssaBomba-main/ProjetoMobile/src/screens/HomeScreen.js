import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { api } from "../api/client";
import { Button, Card, LoadingLabel, Message, ScreenLayout, SectionTitle } from "../components/ui";

export default function HomeScreen({ user, navigate, navigateTab }) {
  const [totals, setTotals] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.dashboard()
      .then(setTotals)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <ScreenLayout title="Início" activeTab="Home" onNavigateTab={navigateTab}>
      <Text style={{ color: "#304352", fontSize: 16 }}>Bem-vindo ao ReservouLabou, {user?.Login || "usuário"}.</Text>
      <Text style={{ color: "#71808a", lineHeight: 21 }}>Consulte os laboratórios e equipamentos e faça sua reserva.</Text>
      <Message error>{error}</Message>
      <SectionTitle>Seu resumo</SectionTitle>
      {loading ? <LoadingLabel /> : totals ? (
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Card style={{ flex: 1 }}><Text style={{ color: "#71808a" }}>Reservas de laboratório</Text><Text style={{ color: "#333333", fontSize: 22, fontWeight: "700" }}>{totals.totalReservasLaboratorio}</Text></Card>
          <Card style={{ flex: 1 }}><Text style={{ color: "#71808a" }}>Reservas de equipamentos</Text><Text style={{ color: "#333333", fontSize: 22, fontWeight: "700" }}>{totals.totalReservasEquipamento}</Text></Card>
        </View>
      ) : <Text style={{ color: "#71808a" }}>Resumo indisponível no momento.</Text>}
      <SectionTitle>Faça uma reserva</SectionTitle>
      <Button title="Reservar laboratório e equipamentos" onPress={() => navigateTab("NovaReservaLaboratorio")} />
      <SectionTitle>Consultar</SectionTitle>
      <Button title="Ver laboratórios disponíveis" onPress={() => navigate("Laboratorios")} secondary />
      <Button title="Minhas reservas" onPress={() => navigateTab("Reservas")} secondary />
      <Card><Text style={{ color: "#304352", fontWeight: "700" }}>Minhas reservas</Text><Text style={{ color: "#71808a", lineHeight: 21 }}>Acompanhe ou cancele suas reservas na aba “Minhas”.</Text></Card>
    </ScreenLayout>
  );
}

