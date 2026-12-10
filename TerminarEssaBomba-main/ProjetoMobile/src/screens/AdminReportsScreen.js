import React, { useEffect, useState } from "react";
import { Text } from "react-native";
import { api } from "../api/client";
import { Card, LoadingLabel, Message, ScreenLayout } from "../components/ui";

function reservationSummary(report) {
  const lab = report.ReservaLaboratorio;
  if (lab) {
    return `${lab.Laboratorio?.NomeLab || "Laboratório"} · ${lab.DataReserva} · ${String(lab.HoraEntrada || "").slice(0, 5)}–${String(lab.HoraSaida || "").slice(0, 5)}`;
  }

  const equipment = report.ReservaEquipamento;
  if (equipment) {
    return `Equipamentos · ${equipment.DataReserva} · ${String(equipment.HoraEntrada || "").slice(0, 5)}–${String(equipment.HoraSaida || "").slice(0, 5)}`;
  }

  return "Reserva relacionada indisponível";
}

function reportDate(value) {
  if (!value) return "Data não informada";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Data não informada" : date.toLocaleString();
}

export default function AdminReportsScreen({ onBack, navigateTab }) {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.adminReports()
      .then(setReports)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <ScreenLayout title="Relatórios dos usuários" onBack={onBack} activeTab="AdminReports" onNavigateTab={navigateTab}>
      <Text style={{ color: "#71808a", lineHeight: 21 }}>
        Relatórios enviados pelos usuários, do mais recente ao mais antigo.
      </Text>
      {loading ? <LoadingLabel /> : null}
      <Message error>{error}</Message>
      {!loading && !error && reports.length === 0 ? (
        <Text style={{ color: "#71808a" }}>Ainda não há relatórios enviados.</Text>
      ) : null}
      {reports.map((report) => (
        <Card key={report.IdRelatorio}>
          <Text style={{ color: "#304352", fontSize: 16, fontWeight: "700" }}>
            {report.Usuario?.Login || "Usuário"}
          </Text>
          <Text style={{ color: "#71808a" }}>{reportDate(report.DataGeracao)}</Text>
          <Text style={{ color: "#3679a6", fontWeight: "600" }}>{reservationSummary(report)}</Text>
          <Text style={{ color: "#333333", lineHeight: 21 }}>{report.Descricao || "Relatório sem descrição."}</Text>
        </Card>
      ))}
    </ScreenLayout>
  );
}
