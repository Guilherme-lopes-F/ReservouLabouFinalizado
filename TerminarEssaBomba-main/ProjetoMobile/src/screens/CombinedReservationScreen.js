import React, { useEffect, useState } from "react";
import { Alert, Platform, Pressable, Text, View } from "react-native";
import { api } from "../api/client";
import { Accordion, Button, Card, Field, LoadingLabel, Message, ScreenLayout } from "../components/ui";
import DateField from "../components/DateField";
import { sendLocalNotification } from "../notifications";

function today() {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
}

function normalize(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function shortTime(value) {
  return String(value || "").slice(0, 5);
}

const FILTER_DAYS = [
  { id: "domingo", name: "Domingo" },
  { id: "segunda-feira", name: "Segunda-feira" },
  { id: "terca-feira", name: "Terça-feira" },
  { id: "quarta-feira", name: "Quarta-feira" },
  { id: "quinta-feira", name: "Quinta-feira" },
  { id: "sexta-feira", name: "Sexta-feira" },
  { id: "sabado", name: "Sábado" },
];

export default function CombinedReservationScreen({ params = {}, navigateTab, onBack }) {
  const [laboratories, setLaboratories] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [labId, setLabId] = useState(params.IdLab ? String(params.IdLab) : "");
  const [quantities, setQuantities] = useState(() => params.IdEquip ? { [String(params.IdEquip)]: "1" } : {});
  const [date, setDate] = useState(today());
  const [start, setStart] = useState("08:00");
  const [end, setEnd] = useState("09:00");
  const [people, setPeople] = useState("1");
  const [draftName, setDraftName] = useState("");
  const [draftDay, setDraftDay] = useState("");
  const [draftFilterDate, setDraftFilterDate] = useState("");
  const [draftStart, setDraftStart] = useState("");
  const [draftEnd, setDraftEnd] = useState("");
  const [filters, setFilters] = useState({ name: "", day: "", date: "", start: "", end: "" });
  const [schedule, setSchedule] = useState(null);
  const [openSection, setOpenSection] = useState("laboratory");
  const [showLabFilters, setShowLabFilters] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [scheduleError, setScheduleError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([api.laboratories(), api.equipment()])
      .then(([labs, items]) => {
        if (!active) return;
        setLaboratories(labs);
        setEquipment(items);
      })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!labId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setSchedule(null);
      setScheduleError("");
      return undefined;
    }
    let active = true;
    setScheduleError("");
    api.labSchedule(labId, date)
      .then((result) => { if (active) setSchedule(result); })
      .catch((err) => { if (active) setScheduleError(err.message); });
    return () => { active = false; };
  }, [labId, date]);

  const visibleLaboratories = laboratories.filter((lab) => {
    if (filters.name && !normalize(lab.NomeLab).includes(normalize(filters.name))) return false;
    if (filters.day && !(lab.DiasDispos || []).some((day) => normalize(day.Dia).startsWith(normalize(filters.day).replace("-feira", "")))) return false;
    if (filters.date && (lab.DiasDispos || []).length) {
      const weekday = FILTER_DAYS[new Date(`${filters.date}T00:00:00`).getDay()].id;
      if (!(lab.DiasDispos || []).some((day) => normalize(day.Dia).startsWith(normalize(weekday).replace("-feira", "")))) return false;
    }
    if (filters.start && filters.end) {
      if (shortTime(lab.HoraEntrada) > filters.start || shortTime(lab.HoraSaida) < filters.end) return false;
    }
    return true;
  });

  const selectedLaboratory = laboratories.find((lab) => String(lab.IdLab) === labId);
  const selectedEquipmentCount = Object.values(quantities).filter((quantity) => Number(quantity) > 0).length;
  const activeFilterLabels = [
    filters.name && `Nome: ${filters.name}`,
    filters.day && `Dia: ${FILTER_DAYS.find((day) => day.id === filters.day)?.name || filters.day}`,
    filters.date && `Data: ${filters.date}`,
    filters.start && filters.end && `Horário: ${filters.start}–${filters.end}`,
  ].filter(Boolean);

  function setEquipmentQuantity(id, value, maximum) {
    const digits = String(value).replace(/[^0-9]/g, "");
    const quantity = digits === "" ? "0" : String(Math.min(Number(digits), Number(maximum || 0)));
    setQuantities((current) => ({ ...current, [String(id)]: quantity }));
  }

  function applyFilters() {
    setFilters({ name: draftName.trim(), day: draftDay, date: draftFilterDate, start: draftStart, end: draftEnd });
    if (draftFilterDate) setDate(draftFilterDate);
  }

  function clearFilters() {
    setDraftName("");
    setDraftDay("");
    setDraftFilterDate("");
    setDraftStart("");
    setDraftEnd("");
    setFilters({ name: "", day: "", date: "", start: "", end: "" });
  }

  function toggleSection(section) {
    setOpenSection((current) => current === section ? null : section);
  }

  async function notifyResult(title, message, action) {
    if (Platform.OS === "web") {
      if (typeof window !== "undefined") window.alert(`${title}\n\n${message}`);
      if (action) action();
      return;
    }
    const delivered = await sendLocalNotification(title, message);
    if (delivered) {
      if (action) action();
      return;
    }
    Alert.alert(title, message, action ? [{ text: "Ver minhas reservas", onPress: action }] : [{ text: "OK" }]);
  }

  async function submit() {
    setError("");
    setSuccess("");
    setBusy(true);
    const selectedEquipment = equipment
      .map((item) => ({ IdEquip: item.IdEquip, Quantidade: Number(quantities[String(item.IdEquip)] || 0) }))
      .filter((item) => item.Quantidade > 0);
    try {
      await api.reserveComplete({
        IdLab: Number(labId),
        DataReserva: date,
        HoraEntrada: start,
        HoraSaida: end,
        QuantidadePessoas: Number(people),
        equipamentos: selectedEquipment,
      });
      await notifyResult("Reserva criada", "Sua reserva foi criada com sucesso.", () => navigateTab("Reservas"));
    } catch (err) {
      setError(err.message);
      await notifyResult("Não foi possível criar a reserva", err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenLayout title="Reservar laboratório e equipamentos" activeTab="NovaReservaLaboratorio" onNavigateTab={navigateTab} onBack={onBack}>
      <Text style={{ color: "#666666", lineHeight: 20 }}>Abra cada etapa para preencher sua reserva. Os equipamentos são opcionais.</Text>
      {loading ? <LoadingLabel /> : null}
      <Message error>{error}</Message>
      <Message>{success}</Message>

      <Accordion
        step="1"
        title="Selecionar laboratório"
        summary={selectedLaboratory?.NomeLab || "Toque para escolher"}
        expanded={openSection === "laboratory"}
        onPress={() => toggleSection("laboratory")}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: showLabFilters }}
          onPress={() => setShowLabFilters((visible) => !visible)}
          style={{ minHeight: 40, paddingHorizontal: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderWidth: 1, borderColor: "#d0d0d0", borderRadius: 4 }}
        >
          <Text style={{ color: "#2f6385", fontSize: 14, fontWeight: "600" }}>{showLabFilters ? "Ocultar filtros" : "Filtrar laboratórios"}</Text>
          <Text style={{ color: "#2f6385", fontSize: 16 }}>{showLabFilters ? "−" : "+"}</Text>
        </Pressable>
        {showLabFilters ? (
          <Card>
            <Field label="Nome do laboratório" value={draftName} onChangeText={setDraftName} placeholder="Ex.: Laboratório 01" />
            <DateField label="Disponível na data" value={draftFilterDate} onChange={setDraftFilterDate} />
            <View style={{ gap: 7 }}>
              <Text style={{ color: "#304352", fontSize: 13, fontWeight: "700" }}>Dia da semana</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
                <Pressable onPress={() => setDraftDay("")} style={{ padding: 8, borderRadius: 4, backgroundColor: draftDay ? "#f1f1f1" : "#e6eef3" }}>
                  <Text style={{ color: draftDay ? "#555555" : "#2f6385", fontWeight: "600" }}>Todos</Text>
                </Pressable>
                {FILTER_DAYS.map((day) => (
                  <Pressable key={day.id} onPress={() => setDraftDay(day.id)} style={{ padding: 8, borderRadius: 4, backgroundColor: draftDay === day.id ? "#e6eef3" : "#f1f1f1" }}>
                    <Text style={{ color: draftDay === day.id ? "#2f6385" : "#555555", fontWeight: "600" }}>{day.name}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1 }}><Field label="Disponível a partir de" value={draftStart} onChangeText={setDraftStart} placeholder="08:00" /></View>
              <View style={{ flex: 1 }}><Field label="Disponível até" value={draftEnd} onChangeText={setDraftEnd} placeholder="17:00" /></View>
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1 }}><Button title="Aplicar" onPress={applyFilters} /></View>
              <View style={{ flex: 1 }}><Button title="Limpar" onPress={clearFilters} secondary /></View>
            </View>
          </Card>
        ) : null}
        <View style={{ padding: 10, gap: 4, borderRadius: 4, backgroundColor: activeFilterLabels.length ? "#eaf2f7" : "#f4f4f4" }}>
          <Text style={{ color: activeFilterLabels.length ? "#2f6385" : "#555555", fontSize: 13, fontWeight: "700" }}>
            {activeFilterLabels.length ? "Filtros aplicados" : "Nenhum filtro aplicado"}
          </Text>
          {activeFilterLabels.length ? (
            <Text style={{ color: "#44545e", fontSize: 12 }}>{activeFilterLabels.join(" · ")}</Text>
          ) : null}
          <Text style={{ color: "#44545e", fontSize: 12 }}>
            {loading ? "Carregando laboratórios…" : `${visibleLaboratories.length} de ${laboratories.length} laboratório(s) exibido(s)`}
          </Text>
        </View>
        {visibleLaboratories.map((lab) => {
          const selected = String(lab.IdLab) === labId;
          return (
            <Pressable
              key={lab.IdLab}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                setLabId(String(lab.IdLab));
                setSuccess("");
                setOpenSection("schedule");
              }}
            >
              <Card style={selected ? { borderColor: "#3679a6", backgroundColor: "#f2f6f8" } : null}>
                <Text style={{ color: "#333333", fontSize: 15, fontWeight: "700" }}>{lab.NomeLab}{selected ? "  ✓" : ""}</Text>
                <Text style={{ color: "#666666" }}>Funcionamento: {shortTime(lab.HoraEntrada)}–{shortTime(lab.HoraSaida)}</Text>
                <Text style={{ color: "#666666" }}>Dias: {(lab.DiasDispos || []).map((day) => day.Dia).join(", ") || "Consulte a disponibilidade"}</Text>
              </Card>
            </Pressable>
          );
        })}
        {!loading && visibleLaboratories.length === 0 ? <Text style={{ color: "#666666" }}>Nenhum laboratório corresponde aos filtros.</Text> : null}
      </Accordion>

      <Accordion
        step="2"
        title="Selecionar data e horário"
        summary={`${date} · ${start}–${end}`}
        expanded={openSection === "schedule"}
        onPress={() => toggleSection("schedule")}
      >
        {!labId ? <Message error>Selecione um laboratório para consultar os horários.</Message> : null}
        <DateField label="Data da reserva" value={date} onChange={setDate} />
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}><Field label="Horário de início" value={start} onChangeText={setStart} placeholder="08:00" /></View>
          <View style={{ flex: 1 }}><Field label="Horário de término" value={end} onChangeText={setEnd} placeholder="09:00" /></View>
        </View>
        <Field label="Quantidade de pessoas (incluindo você)" value={people} onChangeText={(value) => setPeople(value.replace(/[^0-9]/g, ""))} placeholder="1" keyboardType="number-pad" />
        {schedule?.funcionamento ? <Text style={{ color: "#666666" }}>Funcionamento do laboratório: {shortTime(schedule.funcionamento.inicio)}–{shortTime(schedule.funcionamento.fim)}</Text> : null}
        {scheduleError ? <Message error>{scheduleError}</Message> : null}
        {schedule?.ocupados?.length ? (
          <Card>
            <Text style={{ color: "#304352", fontWeight: "700" }}>Horários já ocupados</Text>
            {schedule.ocupados.map((time, index) => <Text key={index} style={{ color: "#666666" }}>{shortTime(time.inicio)}–{shortTime(time.fim)}</Text>)}
          </Card>
        ) : schedule && !schedule.ocupados?.length ? <Text style={{ color: "#3679a6" }}>Sem reservas para este laboratório nessa data.</Text> : null}
      </Accordion>

      <Accordion
        step="3"
        title="Selecionar equipamentos"
        summary={selectedEquipmentCount ? `${selectedEquipmentCount} selecionado(s)` : "Opcional"}
        expanded={openSection === "equipment"}
        onPress={() => toggleSection("equipment")}
      >
        <Text style={{ color: "#666666", lineHeight: 19 }}>Informe a quantidade desejada. Deixe zero para não incluir o item.</Text>
        {equipment.map((item) => (
          <Card key={item.IdEquip}>
            <Text style={{ color: "#333333", fontWeight: "700" }}>{item.NomeEquip}</Text>
            <Text style={{ color: "#666666" }}>Disponível no estoque: {item.Quantidade ?? 0}</Text>
            <Field
              label="Quantidade"
              value={quantities[String(item.IdEquip)] ?? "0"}
              onChangeText={(value) => setEquipmentQuantity(item.IdEquip, value, item.Quantidade)}
              placeholder="0"
              keyboardType="number-pad"
            />
          </Card>
        ))}
        {!loading && equipment.length === 0 ? <Text style={{ color: "#666666" }}>Nenhum equipamento cadastrado.</Text> : null}
      </Accordion>

      <Button title={busy ? "Enviando reserva..." : "Confirmar reserva"} onPress={submit} disabled={busy || loading || !labId || !date} />
    </ScreenLayout>
  );
}
