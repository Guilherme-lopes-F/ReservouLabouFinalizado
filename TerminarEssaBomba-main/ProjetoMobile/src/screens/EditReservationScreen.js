import React, { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { api } from "../api/client";
import { Button, Card, Field, LoadingLabel, Message, ScreenLayout, SectionTitle } from "../components/ui";

function time(value, fallback) { return String(value || fallback).slice(0, 5); }

function reservedEquipment(reservation) {
  return (reservation.Equipamentos || []).reduce((values, item) => {
    values[String(item.IdEquip)] = String(item.Reserva_Equipamento?.Quantidade || 0);
    return values;
  }, {});
}

export default function EditReservationScreen({ params = {}, navigateTab, onBack }) {
  const { type, reservation = {} } = params;
  const isLab = type === "lab";
  const [options, setOptions] = useState([]);
  const [optionId, setOptionId] = useState(String(reservation.Equipamentos?.[0]?.IdEquip || reservation.IdEquip || ""));
  const [quantities, setQuantities] = useState(() => reservedEquipment(reservation));
  const [date, setDate] = useState(String(reservation.DataReserva || "").slice(0, 10));
  const [start, setStart] = useState(time(reservation.HoraEntrada, "08:00"));
  const [end, setEnd] = useState(time(reservation.HoraSaida, "09:00"));
  const [amount, setAmount] = useState(String(reservation.Equipamentos?.[0]?.Reserva_Equipamento?.Quantidade || reservation.Quantidade || 1));
  const [people, setPeople] = useState(String(reservation.QuantidadePessoas || 1));
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.equipment()
      .then((items) => { if (active) setOptions(items); })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function submit() {
    setError("");
    setBusy(true);
    try {
      const common = { DataReserva: date, HoraEntrada: start, HoraSaida: end };
      if (isLab) {
        await api.updateLaboratoryReservation(reservation.IdReservaLab, {
          ...common,
          QuantidadePessoas: Number(people),
          IdReservaEquip: reservation.IdReservaEquip || null,
          equipamentos: options
            .map((item) => ({ IdEquip: item.IdEquip, Quantidade: Number(quantities[String(item.IdEquip)] || 0) }))
            .filter((item) => item.Quantidade > 0),
        });
      } else {
        await api.updateEquipmentReservation(reservation.IdReservaEquip, {
          ...common, IdEquip: Number(optionId), Quantidade: Number(amount),
        });
      }
      navigateTab("Reservas");
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <ScreenLayout title={isLab ? "Editar reserva" : "Editar equipamento"} activeTab="Reservas" onNavigateTab={navigateTab} onBack={onBack}>
      <Text style={{ color: "#71808a", lineHeight: 21 }}>Atualize os dados permitidos. O laboratório desta reserva permanece fixo.</Text>
      {isLab ? (
        <>
          <SectionTitle>Laboratório</SectionTitle>
          <Card><Text style={{ color: "#333333", fontWeight: "600" }}>{reservation.Laboratorio?.NomeLab || "Laboratório reservado"}</Text></Card>
        </>
      ) : null}
      {loading ? <LoadingLabel /> : null}
      {!isLab ? (
        <>
          <SectionTitle>Equipamento</SectionTitle>
          {options.map((item) => {
            const id = String(item.IdEquip);
            const selected = id === optionId;
            return (
              <Pressable key={id} onPress={() => setOptionId(id)}>
                <Card style={selected ? { borderColor: "#3679a6", backgroundColor: "#f2f6f8" } : null}>
                  <Text style={{ color: "#333333", fontWeight: "600" }}>{item.NomeEquip}{selected ? "  ✓" : ""}</Text>
                  <Text style={{ color: "#71808a" }}>Estoque total: {item.Quantidade ?? "—"}</Text>
                </Card>
              </Pressable>
            );
          })}
          <Field label="Quantidade" value={amount} onChangeText={setAmount} placeholder="1" keyboardType="number-pad" />
        </>
      ) : (
        <>
          <SectionTitle>Equipamentos e quantidades</SectionTitle>
          <Text style={{ color: "#71808a" }}>Use 0 para remover um equipamento da reserva.</Text>
          {options.map((item) => (
            <Field
              key={item.IdEquip}
              label={`${item.NomeEquip} (estoque: ${item.Quantidade ?? 0})`}
              value={quantities[String(item.IdEquip)] || "0"}
              onChangeText={(value) => setQuantities((current) => ({ ...current, [String(item.IdEquip)]: value.replace(/[^0-9]/g, "") }))}
              placeholder="0"
              keyboardType="number-pad"
            />
          ))}
          <Field label="Número de pessoas" value={people} onChangeText={setPeople} placeholder="1" keyboardType="number-pad" />
        </>
      )}
      <Field label="Data (AAAA-MM-DD)" value={date} onChangeText={setDate} placeholder="2026-11-30" />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}><Field label="Horário inicial" value={start} onChangeText={setStart} placeholder="08:00" /></View>
        <View style={{ flex: 1 }}><Field label="Horário final" value={end} onChangeText={setEnd} placeholder="09:00" /></View>
      </View>
      <Message error>{error}</Message>
      <Button title={busy ? "Salvando alterações..." : "Salvar alterações"} onPress={submit} disabled={busy || loading || (!isLab && !optionId)} />
    </ScreenLayout>
  );
}
