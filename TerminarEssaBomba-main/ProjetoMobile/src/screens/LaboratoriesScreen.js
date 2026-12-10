import React, { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { api } from "../api/client";
import { Button, Card, LoadingLabel, Message, ScreenLayout, SectionTitle } from "../components/ui";

function time(value) { return String(value || "").slice(0, 5); }

export default function LaboratoriesScreen({ navigate, navigateTab, onBack }) {
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setBusy(true);
    setError("");
    try { setItems(await api.laboratories()); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  useEffect(() => { load(); }, []);

  return (
    <ScreenLayout title="Laboratórios" onNavigateTab={navigateTab} onBack={onBack}>
      <Text style={{ color: "#71808a", lineHeight: 21 }}>Veja horários e dias disponíveis. Toque em reservar para escolher data e período.</Text>
      <Button title={busy ? "Atualizando..." : "Atualizar lista"} onPress={load} secondary disabled={busy} />
      <Message error>{error}</Message>
      {busy && items.length === 0 ? <LoadingLabel /> : null}
      {!busy && items.length === 0 && !error ? <Card><Text style={{ color: "#71808a" }}>Nenhum laboratório cadastrado.</Text></Card> : null}
      {items.map((item) => (
        <Card key={item.IdLab}>
          <SectionTitle>{item.NomeLab}</SectionTitle>
          <Text style={{ color: "#304352" }}>Funcionamento: {time(item.HoraEntrada)}–{time(item.HoraSaida)}</Text>
          <Text style={{ color: "#71808a" }}>Dias: {(item.DiasDispos || []).map((day) => day.Dia).join(", ") || "Consulte a disponibilidade"}</Text>
          <Button title="Reservar este laboratório" onPress={() => navigate("NovaReserva", { IdLab: item.IdLab })} />
        </Card>
      ))}
    </ScreenLayout>
  );
}

