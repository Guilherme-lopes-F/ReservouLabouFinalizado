import React, { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { api } from "../api/client";
import { Button, Card, Field, LoadingLabel, Message, ScreenLayout, SectionTitle } from "../components/ui";

function today() {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
}

export default function NewEquipmentReservationScreen({ params = {}, navigateTab, onBack }) {
  const [equipment, setEquipment] = useState([]);
  const [equipmentId, setEquipmentId] = useState(params.IdEquip ? String(params.IdEquip) : "");
  const [date, setDate] = useState(today());
  const [start, setStart] = useState("08:00");
  const [end, setEnd] = useState("09:00");
  const [quantity, setQuantity] = useState("1");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.equipment().then(setEquipment).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, []);

  async function submit() {
    setError("");
    setBusy(true);
    try {
      await api.reserveEquipment({
        IdEquip: Number(equipmentId),
        DataReserva: date,
        HoraEntrada: start,
        HoraSaida: end,
        Quantidade: Number(quantity),
      });
      navigateTab("Reservas");
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <ScreenLayout title="Reservar equipamento" activeTab="NovaReservaLaboratorio" onNavigateTab={navigateTab} onBack={onBack}>
      <Text style={{ color: "#71808a", lineHeight: 21 }}>Selecione o item e informe a data no formato AAAA-MM-DD.</Text>
      {loading ? <LoadingLabel /> : null}
      <SectionTitle>Equipamento</SectionTitle>
      {equipment.map((item) => (
        <Pressable key={item.IdEquip} onPress={() => setEquipmentId(String(item.IdEquip))}>
          <Card style={String(item.IdEquip) === equipmentId ? { borderColor: "#3679a6", backgroundColor: "#f2f6f8" } : null}>
            <Text style={{ color: "#333333", fontWeight: "600" }}>{item.NomeEquip}{String(item.IdEquip) === equipmentId ? "  ✓" : ""}</Text>
            <Text style={{ color: "#71808a" }}>Estoque total: {item.Quantidade ?? "—"}</Text>
          </Card>
        </Pressable>
      ))}
      <Field label="Data" value={date} onChangeText={setDate} placeholder="2026-11-30" />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}><Field label="Horário inicial" value={start} onChangeText={setStart} placeholder="08:00" /></View>
        <View style={{ flex: 1 }}><Field label="Horário final" value={end} onChangeText={setEnd} placeholder="09:00" /></View>
      </View>
      <Field label="Quantidade" value={quantity} onChangeText={setQuantity} placeholder="1" keyboardType="number-pad" />
      <Message error>{error}</Message>
      <Button title={busy ? "Enviando reserva..." : "Confirmar reserva"} onPress={submit} disabled={busy || loading || !equipmentId} />
    </ScreenLayout>
  );
}
