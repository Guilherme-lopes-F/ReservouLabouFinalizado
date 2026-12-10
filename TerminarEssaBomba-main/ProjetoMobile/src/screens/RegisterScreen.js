import React, { useState } from "react";
import { Text, View } from "react-native";
import { api } from "../api/client";
import { Button, Field, Message, ScreenLayout } from "../components/ui";

export default function RegisterScreen({ onAuthenticated, onBack }) {
  const [login, setLogin] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [chaveAdmin, setChaveAdmin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError("");
    if (senha !== confirmacao) {
      setError("As senhas não coincidem.");
      return;
    }
    setBusy(true);
    try {
      const user = await api.register({ Login: login.trim(), Senha: senha, ChaveADM: chaveAdmin });
      onAuthenticated(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenLayout title="Cadastro" showTabs={false} onBack={onBack}>
      <View style={{ gap: 16, paddingTop: 12 }}>
        <Text style={{ color: "#71808a", fontSize: 15, lineHeight: 22 }}>Use os mesmos dados de acesso cadastrados no sistema.</Text>
        <Field label="Usuário" value={login} onChangeText={setLogin} placeholder="Escolha um login" />
        <Field label="Senha" value={senha} onChangeText={setSenha} placeholder="Sua senha" secureTextEntry />
        <Field label="Confirmar senha" value={confirmacao} onChangeText={setConfirmacao} placeholder="Digite novamente" secureTextEntry />
        <Field label="Chave de administrador (opcional)" value={chaveAdmin} onChangeText={setChaveAdmin} placeholder="Preencha somente se for administrador" secureTextEntry />
        <Message error>{error}</Message>
        <Button title={busy ? "Cadastrando..." : "Cadastrar"} onPress={submit} disabled={busy || !login || !senha || !confirmacao} />
      </View>
    </ScreenLayout>
  );
}


