import React, { useEffect, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

const monthNames = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const weekdays = ["D", "S", "T", "Q", "Q", "S", "S"];

function toISO(year, month, day) {
  return [year, String(month + 1).padStart(2, "0"), String(day).padStart(2, "0")].join("-");
}

function parseISO(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || "");
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return date.getFullYear() === Number(match[1]) && date.getMonth() === Number(match[2]) - 1 && date.getDate() === Number(match[3]) ? date : null;
}

function formatDate(value) {
  const date = parseISO(value);
  if (!date) return "";
  return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;
}

function parseBrazilianDate(value) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return toISO(year, month - 1, day);
}

export default function DateField({ label, value, onChange }) {
  const [open, setOpen] = useState(false);
  const [typedDate, setTypedDate] = useState(() => formatDate(value));
  const [dateError, setDateError] = useState("");
  const lastPropValue = useRef(value || "");
  const selected = parseISO(value);
  const today = new Date();
  const [visibleMonth, setVisibleMonth] = useState(() => selected || new Date(today.getFullYear(), today.getMonth(), 1));
  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];
  while (cells.length % 7) cells.push(null);
  const minimumMonth = today.getFullYear() * 12 + today.getMonth();
  const currentMonth = year * 12 + month;

  useEffect(() => {
    if ((value || "") !== lastPropValue.current) {
      lastPropValue.current = value || "";
      setTypedDate(formatDate(value));
      setDateError("");
    }
  }, [value]);

  function changeMonth(offset) {
    setVisibleMonth(new Date(year, month + offset, 1));
  }

  function toggleCalendar() {
    if (!open && selected) setVisibleMonth(selected);
    setOpen((current) => !current);
  }

  function updateTypedDate(input) {
    const digits = input.replace(/\D/g, "").slice(0, 8);
    const formatted = digits.length > 4
      ? `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
      : digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
    setTypedDate(formatted);
    setDateError("");

    if (digits.length === 8) {
      const isoDate = parseBrazilianDate(formatted);
      const todayISO = toISO(today.getFullYear(), today.getMonth(), today.getDate());
      if (!isoDate || isoDate < todayISO) {
        lastPropValue.current = "";
        onChange("");
        setDateError("Digite uma data válida a partir de hoje.");
        return;
      }
      lastPropValue.current = isoDate;
      onChange(isoDate);
      return;
    }

    lastPropValue.current = "";
    onChange("");
  }

  function selectDate(isoDate) {
    lastPropValue.current = isoDate;
    setTypedDate(formatDate(isoDate));
    setDateError("");
    onChange(isoDate);
    setOpen(false);
  }

  function finishTyping() {
    if (typedDate && typedDate.length !== 10) {
      setDateError("Complete a data no formato DD/MM/AAAA.");
    }
  }

  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: "#333333", fontSize: 13, fontWeight: "600" }}>{label}</Text>
      <View style={{ minHeight: 44, paddingLeft: 11, paddingRight: 6, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: dateError ? "#a14343" : "#bdbdbd", borderRadius: 4, backgroundColor: "#ffffff" }}>
        <TextInput
          value={typedDate}
          onChangeText={updateTypedDate}
          onBlur={finishTyping}
          keyboardType="default"
          placeholder="DD/MM/AAAA"
          placeholderTextColor="#87909b"
          maxLength={10}
          style={{ flex: 1, paddingVertical: 9, color: "#222222", fontSize: 14 }}
        />
        <Pressable accessibilityRole="button" accessibilityLabel="Abrir calendário" onPress={toggleCalendar} style={{ paddingHorizontal: 9, paddingVertical: 6 }}>
          <Text style={{ color: "#3679a6", fontSize: 18 }}>▦</Text>
        </Pressable>
      </View>
      {dateError ? <Text style={{ color: "#a14343", fontSize: 12 }}>{dateError}</Text> : null}
      {open ? (
        <View style={{ padding: 10, gap: 8, borderWidth: 1, borderColor: "#d0d0d0", borderRadius: 5, backgroundColor: "#ffffff" }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Mês anterior" disabled={currentMonth <= minimumMonth} onPress={() => changeMonth(-1)} style={{ padding: 7, opacity: currentMonth <= minimumMonth ? 0.35 : 1 }}>
              <Text style={{ color: "#3679a6", fontSize: 18 }}>‹</Text>
            </Pressable>
            <Text style={{ color: "#304352", fontWeight: "700" }}>{monthNames[month]} {year}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Próximo mês" onPress={() => changeMonth(1)} style={{ padding: 7 }}>
              <Text style={{ color: "#3679a6", fontSize: 18 }}>›</Text>
            </Pressable>
          </View>
          <View style={{ flexDirection: "row" }}>
            {weekdays.map((day, index) => <Text key={index} style={{ width: "14.285%", color: "#71808a", fontSize: 12, fontWeight: "700", textAlign: "center" }}>{day}</Text>)}
          </View>
          {Array.from({ length: cells.length / 7 }, (_, row) => (
            <View key={row} style={{ flexDirection: "row" }}>
              {cells.slice(row * 7, row * 7 + 7).map((day, column) => {
                const dateValue = day ? toISO(year, month, day) : "";
                const isPast = Boolean(day && dateValue < toISO(today.getFullYear(), today.getMonth(), today.getDate()));
                const isSelected = dateValue && dateValue === value;
                return (
                  <Pressable key={column} disabled={!day || isPast} onPress={() => selectDate(dateValue)} style={{ width: "14.285%", height: 36, alignItems: "center", justifyContent: "center", borderRadius: 18, backgroundColor: isSelected ? "#3679a6" : "transparent", opacity: !day || isPast ? 0.35 : 1 }}>
                    <Text style={{ color: isSelected ? "#ffffff" : "#333333", fontSize: 13 }}>{day || ""}</Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
