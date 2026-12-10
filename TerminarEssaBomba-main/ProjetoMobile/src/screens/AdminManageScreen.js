import React, { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { api } from "../api/client";
import { Button, Card, Field, LoadingLabel, Message, ScreenLayout } from "../components/ui";

const weekDays = [
  ["segunda-feira", "Segunda"],
  ["terca-feira", "Terça"],
  ["quarta-feira", "Quarta"],
  ["quinta-feira", "Quinta"],
  ["sexta-feira", "Sexta"],
  ["sabado", "Sábado"],
  ["domingo", "Domingo"],
];

export default function AdminManageScreen({ onBack, navigateTab }) {
  const [section, setSection] = useState("laboratory");
  const [laboratories, setLaboratories] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [editing, setEditing] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function loadData() {
    setLoading(true);
    try {
      const [labs, items] = await Promise.all([api.laboratories(), api.equipment()]);
      setLaboratories(labs);
      setEquipment(items);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadData(); }, []);

  function startEditingLab(lab) {
    setEditing({
      type: "laboratory",
      id: lab.IdLab,
      name: lab.NomeLab,
      start: String(lab.HoraEntrada || "08:00").slice(0, 5),
      end: String(lab.HoraSaida || "17:00").slice(0, 5),
      days: (lab.DiasDispos || []).map((day) => day.Dia),
    });
    setConfirmDelete(null);
    setError("");
    setSuccess("");
  }

  function startEditingEquipment(item) {
    setEditing({ type: "equipment", id: item.IdEquip, name: item.NomeEquip, quantity: String(item.Quantidade || 0) });
    setConfirmDelete(null);
    setError("");
    setSuccess("");
  }

  function toggleDay(day) {
    setEditing((current) => ({
      ...current,
      days: current.days.includes(day) ? current.days.filter((value) => value !== day) : [...current.days, day],
    }));
  }

  async function saveChanges() {
    if (!editing) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      if (editing.type === "laboratory") {
        await api.adminUpdateLaboratory(editing.id, {
          NomeLab: editing.name.trim(),
          HoraEntrada: editing.start,
          HoraSaida: editing.end,
          Dias: editing.days,
        });
        setSuccess("Laboratório atualizado.");
      } else {
        await api.adminUpdateEquipment(editing.id, {
          NomeEquip: editing.name.trim(),
          Quantidade: Number(editing.quantity),
        });
        setSuccess("Equipamento atualizado.");
      }
      setEditing(null);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteItem(item) {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      if (item.type === "laboratory") {
        await api.adminDeleteLaboratory(item.id);
        setSuccess("Laboratório excluído.");
      } else {
        await api.adminDeleteEquipment(item.id);
        setSuccess("Equipamento excluído.");
      }
      setConfirmDelete(null);
      await loadData();
    } catch (err) {
      setError(err.message);
      setConfirmDelete(null);
    } finally {
      setBusy(false);
    }
  }

  const editForm = editing ? (
    <Card>
      <Text style={{ color: "#304352", fontSize: 16, fontWeight: "700" }}>
        {editing.type === "laboratory" ? "Editar laboratório" : "Editar equipamento"}
      </Text>
      <Field label="Nome" value={editing.name} onChangeText={(name) => setEditing((current) => ({ ...current, name }))} placeholder="Nome" />
      {editing.type === "laboratory" ? (
        <>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}><Field label="Abre às" value={editing.start} onChangeText={(start) => setEditing((current) => ({ ...current, start }))} placeholder="08:00" /></View>
            <View style={{ flex: 1 }}><Field label="Fecha às" value={editing.end} onChangeText={(end) => setEditing((current) => ({ ...current, end }))} placeholder="17:00" /></View>
          </View>
          <Text style={{ color: "#333333", fontSize: 13, fontWeight: "600" }}>Dias de funcionamento</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {weekDays.map(([value, label]) => {
              const selected = editing.days.includes(value);
              return (
                <Pressable key={value} onPress={() => toggleDay(value)} style={{ padding: 9, borderRadius: 4, backgroundColor: selected ? "#e6eef3" : "#ffffff", borderWidth: 1, borderColor: selected ? "#3679a6" : "#d0d0d0" }}>
                  <Text style={{ color: selected ? "#2f6385" : "#555555", fontWeight: "600" }}>{label}{selected ? " ✓" : ""}</Text>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : (
        <Field label="Quantidade em estoque" value={editing.quantity} onChangeText={(quantity) => setEditing((current) => ({ ...current, quantity: quantity.replace(/[^0-9]/g, "") }))} placeholder="0" keyboardType="number-pad" />
      )}
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}><Button title={busy ? "Salvando..." : "Salvar alterações"} onPress={saveChanges} disabled={busy || !editing.name.trim() || (editing.type === "laboratory" && editing.days.length === 0) || (editing.type === "equipment" && !/^\d+$/.test(editing.quantity))} /></View>
        <View style={{ flex: 1 }}><Button title="Cancelar" onPress={() => setEditing(null)} secondary /></View>
      </View>
    </Card>
  ) : null;

  return (
    <ScreenLayout title="Editar cadastros" onBack={onBack} activeTab="AdminManage" onNavigateTab={navigateTab}>
      <Text style={{ color: "#71808a", lineHeight: 21 }}>Edite os dados ou exclua cadastros que ainda não tenham reservas.</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}><Button title="Laboratórios" onPress={() => { setSection("laboratory"); setEditing(null); setConfirmDelete(null); }} secondary={section !== "laboratory"} /></View>
        <View style={{ flex: 1 }}><Button title="Equipamentos" onPress={() => { setSection("equipment"); setEditing(null); setConfirmDelete(null); }} secondary={section !== "equipment"} /></View>
      </View>
      <Message error>{error}</Message>
      <Message>{success}</Message>
      {loading ? <LoadingLabel /> : null}
      {editForm}

      {section === "laboratory" ? laboratories.map((lab) => {
        const deleting = confirmDelete?.type === "laboratory" && confirmDelete.id === lab.IdLab;
        return (
          <Card key={lab.IdLab}>
            <Text style={{ color: "#304352", fontWeight: "700" }}>{lab.NomeLab}</Text>
            <Text style={{ color: "#71808a" }}>{String(lab.HoraEntrada || "").slice(0, 5)}–{String(lab.HoraSaida || "").slice(0, 5)}</Text>
            <Text style={{ color: "#71808a" }}>{(lab.DiasDispos || []).map((day) => day.Dia).join(", ") || "Dias não definidos"}</Text>
            {deleting ? (
              <><Text style={{ color: "#a14343" }}>Excluir este laboratório?</Text><View style={{ flexDirection: "row", gap: 8 }}><View style={{ flex: 1 }}><Button title="Confirmar exclusão" onPress={() => deleteItem({ type: "laboratory", id: lab.IdLab })} disabled={busy} /></View><View style={{ flex: 1 }}><Button title="Cancelar" onPress={() => setConfirmDelete(null)} secondary /></View></View></>
            ) : (
              <View style={{ flexDirection: "row", gap: 8 }}><View style={{ flex: 1 }}><Button title="Editar" onPress={() => startEditingLab(lab)} secondary /></View><View style={{ flex: 1 }}><Button title="Excluir" onPress={() => { setEditing(null); setConfirmDelete({ type: "laboratory", id: lab.IdLab }); }} secondary /></View></View>
            )}
          </Card>
        );
      }) : equipment.map((item) => {
        const deleting = confirmDelete?.type === "equipment" && confirmDelete.id === item.IdEquip;
        return (
          <Card key={item.IdEquip}>
            <Text style={{ color: "#304352", fontWeight: "700" }}>{item.NomeEquip}</Text>
            <Text style={{ color: "#71808a" }}>Estoque: {item.Quantidade || 0}</Text>
            {deleting ? (
              <><Text style={{ color: "#a14343" }}>Excluir este equipamento?</Text><View style={{ flexDirection: "row", gap: 8 }}><View style={{ flex: 1 }}><Button title="Confirmar exclusão" onPress={() => deleteItem({ type: "equipment", id: item.IdEquip })} disabled={busy} /></View><View style={{ flex: 1 }}><Button title="Cancelar" onPress={() => setConfirmDelete(null)} secondary /></View></View></>
            ) : (
              <View style={{ flexDirection: "row", gap: 8 }}><View style={{ flex: 1 }}><Button title="Editar" onPress={() => startEditingEquipment(item)} secondary /></View><View style={{ flex: 1 }}><Button title="Excluir" onPress={() => { setEditing(null); setConfirmDelete({ type: "equipment", id: item.IdEquip }); }} secondary /></View></View>
            )}
          </Card>
        );
      })}
      {!loading && (section === "laboratory" ? laboratories.length === 0 : equipment.length === 0) ? (
        <Text style={{ color: "#71808a" }}>Nenhum cadastro encontrado.</Text>
      ) : null}
    </ScreenLayout>
  );
}
