import React, { useEffect, useState } from "react";
import { Alert, Platform, Text } from "react-native";
import { api } from "../api/client";
import { Button, Card, LoadingLabel, Message, ScreenLayout, SectionTitle } from "../components/ui";

function shortDate(value) {
  return String(value || "").slice(0, 10).split("-").reverse().join("/");
}
function shortTime(value) { return String(value || "").slice(0, 5); }

export default function ReservationsScreen({ navigate, navigateTab, onBack }) {
  const [data, setData] = useState({ reservasLaboratorio: [], reservasEquipamento: [] });
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setBusy(true);
    setError("");
    try { setData(await api.reservations()); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  useEffect(() => { load(); }, []);

  function cancel(type, id) {
    const confirmCancel = async () => {
      setError("");
      try {
        if (type === "lab") await api.cancelLaboratory(id);
        else await api.cancelEquipment(id);
        await load();
      } catch (err) { setError(err.message); }
    };

    if (Platform.OS === "web") {
      if (globalThis.confirm("Deseja cancelar esta reserva?")) confirmCancel();
      return;
    }

    Alert.alert("Cancelar reserva", "Deseja cancelar esta reserva?", [
      { text: "Voltar", style: "cancel" },
      { text: "Cancelar reserva", style: "destructive", onPress: confirmCancel },
    ]);
  }

  const labs = data.reservasLaboratorio || [];
  const items = data.reservasEquipamento || [];

  return (
    <ScreenLayout title="Minhas reservas" activeTab="Reservas" onNavigateTab={navigateTab} onBack={onBack}>
      <Text style={{ color: "#71808a", lineHeight: 21 }}>Aqui aparecem suas reservas atuais e anteriores. Você pode cancelar uma reserva quando necessário.</Text>
      <Button title={busy ? "Atualizando..." : "Atualizar reservas"} onPress={load} secondary disabled={busy} />
      <Message error>{error}</Message>
      {busy && labs.length + items.length === 0 ? <LoadingLabel /> : null}
      <SectionTitle>Laboratórios</SectionTitle>
      {labs.map((reservation) => (
        <Card key={reservation.IdReservaLab}>
          <Text style={{ color: "#333333", fontSize: 16, fontWeight: "700" }}>{reservation.Laboratorio?.NomeLab || "Laboratório"}</Text>
          <Text style={{ color: "#71808a" }}>{shortDate(reservation.DataReserva)} · {shortTime(reservation.HoraEntrada)}–{shortTime(reservation.HoraSaida)}</Text>
          <Text style={{ color: "#71808a" }}>Pessoas: {reservation.QuantidadePessoas}</Text>
          {(reservation.Equipamentos || []).map((equipment) => (
            <Text key={equipment.IdEquip} style={{ color: "#71808a" }}>{equipment.NomeEquip} · quantidade {equipment.Reserva_Equipamento?.Quantidade || 1}</Text>
          ))}
          {reservation.Concluida ? (
            <Text style={{ color: "#3e6b57", fontWeight: "600" }}>Concluída · relatório enviado</Text>
          ) : (
            <>
              <Button title="Editar reserva" onPress={() => navigate("EditarReserva", { type: "lab", reservation })} />
              <Button title="Concluir e preencher relatório" onPress={() => navigate("Relatorio", { type: "lab", reservation })} />
              <Button title="Cancelar reserva" onPress={() => cancel("lab", reservation.IdReservaLab)} secondary />
            </>
          )}
        </Card>
      ))}
      {labs.length === 0 && !busy ? <Text style={{ color: "#87909b" }}>Nenhuma reserva de laboratório.</Text> : null}
      <SectionTitle>Equipamentos</SectionTitle>
      {items.map((reservation) => (
        <Card key={reservation.IdReservaEquip}>
          <Text style={{ color: "#333333", fontSize: 16, fontWeight: "700" }}>{shortDate(reservation.DataReserva)} · {shortTime(reservation.HoraEntrada)}–{shortTime(reservation.HoraSaida)}</Text>
          {(reservation.Equipamentos || []).map((equipment) => (
            <Text key={equipment.IdEquip} style={{ color: "#71808a" }}>{equipment.NomeEquip || "Equipamento"} · quantidade {equipment.Reserva_Equipamento?.Quantidade || 1}</Text>
          ))}
          {reservation.Concluida ? (
            <Text style={{ color: "#3e6b57", fontWeight: "600" }}>Concluída · relatório enviado</Text>
          ) : (
            <>
              <Button title="Editar reserva" onPress={() => navigate("EditarReserva", { type: "equipment", reservation })} />
              <Button title="Concluir e preencher relatório" onPress={() => navigate("Relatorio", { type: "equipment", reservation })} />
              <Button title="Cancelar reserva" onPress={() => cancel("equipment", reservation.IdReservaEquip)} secondary />
            </>
          )}
        </Card>
      ))}
      {items.length === 0 && !busy ? <Text style={{ color: "#87909b" }}>Nenhuma reserva de equipamento.</Text> : null}
      {labs.length + items.length === 0 && !busy ? <Button title="Encontrar um laboratório" onPress={() => navigate("Laboratorios")} /> : null}
    </ScreenLayout>
  );
}
