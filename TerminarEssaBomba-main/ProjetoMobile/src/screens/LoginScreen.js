import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Text, View } from "react-native";
import { api } from "../api/client";
import { Button, Field, Message, ScreenLayout } from "../components/ui";

export default function LoginScreen({ onAuthenticated, onRegister }) {
  const [login, setLogin] = useState("");
  const [senha, setSenha] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError("");
    setBusy(true);
    try {
      const user = await api.login({ Login: login.trim(), Senha: senha });
      onAuthenticated(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenLayout title="Login" showTabs={false} brandPlacement="center">
      <View style={{ gap: 16, paddingTop: 12 }}>
        <Text style={{ color: "#71808a", fontSize: 15, lineHeight: 22 }}>Acesse para reservar laboratórios e equipamentos.</Text>
        <Field label="Usuário" value={login} onChangeText={setLogin} placeholder="Seu login" />
        <Field label="Senha" value={senha} onChangeText={setSenha} placeholder="Sua senha" secureTextEntry />
        <Message error>{error}</Message>
        <Button title={busy ? "Entrando..." : "Entrar"} onPress={submit} disabled={busy || !login || !senha} />
        <Button title="Criar uma conta" onPress={onRegister} secondary />
      </View>
    </ScreenLayout>
  );
}

