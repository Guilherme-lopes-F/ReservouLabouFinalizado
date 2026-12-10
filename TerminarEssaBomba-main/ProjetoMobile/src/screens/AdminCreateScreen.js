import React, { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { api } from "../api/client";
import { Button, Card, Field, LoadingLabel, Message, ScreenLayout, SectionTitle } from "../components/ui";

const weekDays = [
  ["segunda-feira", "Segunda"],
  ["terca-feira", "Terça"],
  ["quarta-feira", "Quarta"],
  ["quinta-feira", "Quinta"],
  ["sexta-feira", "Sexta"],
  ["sabado", "Sábado"],
  ["domingo", "Domingo"],
];

export default function AdminCreateScreen({ onBack, navigateTab }) {
  const [section, setSection] = useState("laboratory");
  const [labName, setLabName] = useState("");
  const [labStart, setLabStart] = useState("08:00");
  const [labEnd, setLabEnd] = useState("17:00");
  const [labDays, setLabDays] = useState([]);
  const [equipmentName, setEquipmentName] = useState("");
  const [initialStock, setInitialStock] = useState("1");
  const [equipment, setEquipment] = useState([]);
  const [stockInputs, setStockInputs] = useState({});
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function loadEquipment() {
    setLoading(true);
    try {
      setEquipment(await api.equipment());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadEquipment(); }, []);

  function toggleDay(day) {
    setLabDays((current) => current.includes(day)
      ? current.filter((item) => item !== day)
      : [...current, day]);
  }

  async function createLaboratory() {
    setError("");
    setSuccess("");
    setBusy(true);
    try {
      await api.adminCreateLaboratory({
        NomeLab: labName.trim(),
        HoraEntrada: labStart,
        HoraSaida: labEnd,
        Dias: labDays,
      });
      setSuccess("Laboratório cadastrado. Ele já aparece para os usuários fazerem reservas.");
      setLabName("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function createEquipment() {
    setError("");
    setSuccess("");
    setBusy(true);
    try {
      await api.adminCreateEquipment({ NomeEquip: equipmentName.trim(), Quantidade: Number(initialStock) });
      setSuccess("Equipamento cadastrado.");
      setEquipmentName("");
      setInitialStock("1");
      await loadEquipment();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function addStock(item) {
    const amount = Number(stockInputs[item.IdEquip]);
    setError("");
    setSuccess("");
    setBusy(true);
    try {
      await api.adminAddEquipmentStock(item.IdEquip, amount);
      setStockInputs((current) => ({ ...current, [item.IdEquip]: "" }));
      setSuccess(`Estoque de ${item.NomeEquip} atualizado.`);
      await loadEquipment();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenLayout title="Criar e repor estoque" onBack={onBack} activeTab="AdminCreate" onNavigateTab={navigateTab}>
      <Text style={{ color: "#71808a", lineHeight: 21 }}>
        Cadastre laboratórios e equipamentos ou registre unidades que chegaram.
      </Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}><Button title="Laboratório" onPress={() => { setSection("laboratory"); setError(""); setSuccess(""); }} secondary={section !== "laboratory"} /></View>
        <View style={{ flex: 1 }}><Button title="Equipamento" onPress={() => { setSection("equipment"); setError(""); setSuccess(""); }} secondary={section !== "equipment"} /></View>
      </View>
      <Message error>{error}</Message>
      <Message>{success}</Message>

      {section === "laboratory" ? (
        <>
          <SectionTitle>Novo laboratório</SectionTitle>
          <Field label="Nome" value={labName} onChangeText={setLabName} placeholder="Ex.: Laboratório 04" />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}><Field label="Abre às" value={labStart} onChangeText={setLabStart} placeholder="08:00" /></View>
            <View style={{ flex: 1 }}><Field label="Fecha às" value={labEnd} onChangeText={setLabEnd} placeholder="17:00" /></View>
          </View>
          <Text style={{ color: "#333333", fontSize: 13, fontWeight: "600" }}>Dias de funcionamento</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {weekDays.map(([value, label]) => {
              const selected = labDays.includes(value);
              return (
                <Pressable key={value} onPress={() => toggleDay(value)} style={{ padding: 9, borderRadius: 4, backgroundColor: selected ? "#e6eef3" : "#ffffff", borderWidth: 1, borderColor: selected ? "#3679a6" : "#d0d0d0" }}>
                  <Text style={{ color: selected ? "#2f6385" : "#555555", fontWeight: "600" }}>{label}{selected ? " ✓" : ""}</Text>
                </Pressable>
              );
            })}
          </View>
          <Button title={busy ? "Salvando..." : "Cadastrar laboratório"} onPress={createLaboratory} disabled={busy || !labName.trim() || labDays.length === 0} />
        </>
      ) : (
        <>
          <SectionTitle>Novo equipamento</SectionTitle>
          <Field label="Nome" value={equipmentName} onChangeText={setEquipmentName} placeholder="Ex.: Cabo VGA" />
          <Field label="Quantidade inicial" value={initialStock} onChangeText={setInitialStock} placeholder="1" keyboardType="number-pad" />
          <Button title={busy ? "Salvando..." : "Cadastrar equipamento"} onPress={createEquipment} disabled={busy || !equipmentName.trim() || !/^\d+$/.test(initialStock)} />
          <SectionTitle>Equipamentos cadastrados</SectionTitle>
          {loading ? <LoadingLabel /> : null}
          {equipment.map((item) => (
            <Card key={item.IdEquip}>
              <Text style={{ color: "#304352", fontWeight: "700" }}>{item.NomeEquip}</Text>
              <Text style={{ color: "#71808a" }}>Estoque atual: {item.Quantidade || 0}</Text>
              <Field
                label="Unidades que chegaram"
                value={stockInputs[item.IdEquip] || ""}
                onChangeText={(value) => setStockInputs((current) => ({ ...current, [item.IdEquip]: value.replace(/[^0-9]/g, "") }))}
                placeholder="Ex.: 2"
                keyboardType="number-pad"
              />
              <Button title={busy ? "Salvando..." : "Adicionar ao estoque"} onPress={() => addStock(item)} disabled={busy || !/^\d+$/.test(stockInputs[item.IdEquip] || "") || Number(stockInputs[item.IdEquip]) < 1} />
            </Card>
          ))}
          {!loading && equipment.length === 0 ? <Text style={{ color: "#71808a" }}>Ainda não há equipamentos cadastrados.</Text> : null}
        </>
      )}
    </ScreenLayout>
  );
}
