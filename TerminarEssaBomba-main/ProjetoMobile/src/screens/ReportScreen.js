import React, { useState } from "react";
import { Text } from "react-native";
import { api } from "../api/client";
import { Button, Field, Message, ScreenLayout } from "../components/ui";

export default function ReportScreen({ params = {}, navigateTab, onBack }) {
  const { type = "lab", reservation = {} } = params;
  const [report, setReport] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError("");
    setBusy(true);
    try {
      if (type === "equipment") {
        await api.completeEquipmentReservation(reservation.IdReservaEquip, report);
      } else {
        await api.completeLaboratoryReservation(reservation.IdReservaLab, report);
      }
      navigateTab("Reservas");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenLayout title="Relatório da reserva" activeTab="Reservas" onNavigateTab={navigateTab} onBack={onBack}>
      <Text style={{ color: "#71808a", lineHeight: 21 }}>
        Descreva como foi o uso da reserva. Ao salvar o relatório, a reserva será marcada como concluída.
      </Text>
      <Field
        label="Relatório"
        value={report}
        onChangeText={setReport}
        placeholder="Descreva as atividades realizadas, ocorrências e observações..."
        multiline
      />
      <Message error>{error}</Message>
      <Button title={busy ? "Salvando relatório..." : "Salvar relatório e concluir"} onPress={submit} disabled={busy || report.trim().length < 10} />
    </ScreenLayout>
  );
}
