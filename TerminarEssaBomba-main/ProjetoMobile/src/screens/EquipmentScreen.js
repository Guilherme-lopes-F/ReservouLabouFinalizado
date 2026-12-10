import React, { useEffect, useState } from "react";
import { Text } from "react-native";
import { api } from "../api/client";
import { Button, Card, LoadingLabel, Message, ScreenLayout, SectionTitle } from "../components/ui";

function time(value) { return String(value || "").slice(0, 5); }

export default function EquipmentScreen({ navigate, navigateTab, onBack }) {
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setBusy(true);
    setError("");
    try { setItems(await api.equipment()); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  useEffect(() => { load(); }, []);

  return (
    <ScreenLayout title="Equipamentos" onNavigateTab={navigateTab} onBack={onBack}>
      <Text style={{ color: "#71808a", lineHeight: 21 }}>Consulte o estoque e faça uma reserva para o período desejado.</Text>
      <Button title={busy ? "Atualizando..." : "Atualizar lista"} onPress={load} secondary disabled={busy} />
      <Message error>{error}</Message>
      {busy && items.length === 0 ? <LoadingLabel /> : null}
      {!busy && items.length === 0 && !error ? <Card><Text style={{ color: "#71808a" }}>Nenhum equipamento cadastrado.</Text></Card> : null}
      {items.map((item) => (
        <Card key={item.IdEquip}>
          <SectionTitle>{item.NomeEquip}</SectionTitle>
          <Text style={{ color: "#304352" }}>Quantidade total: {item.Quantidade ?? "—"}</Text>
          {item.Durabilidade ? <Text style={{ color: "#71808a" }}>Durabilidade: {item.Durabilidade}</Text> : null}
          {(item.DiasDispos || []).length ? <Text style={{ color: "#71808a" }}>Dias: {item.DiasDispos.map((day) => day.Dia).join(", ")}</Text> : null}
          {(item.HoraEntrada || item.HoraSaida) ? <Text style={{ color: "#71808a" }}>Disponível: {time(item.HoraEntrada)}–{time(item.HoraSaida)}</Text> : null}
          <Button title="Reservar este equipamento" onPress={() => navigate("NovaReserva", { IdEquip: item.IdEquip })} />
        </Card>
      ))}
    </ScreenLayout>
  );
}


