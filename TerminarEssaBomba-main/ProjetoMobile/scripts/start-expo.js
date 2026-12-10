const dgram = require("dgram");
const { spawn } = require("child_process");
const os = require("os");
const path = require("path");

function detectLocalIp() {
  return new Promise((resolve) => {
    const socket = dgram.createSocket("udp4");
    let settled = false;
    const finish = (address) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      socket.close();
      resolve(address);
    };
    const timeout = setTimeout(() => finish(null), 1500);

    socket.once("error", () => finish(null));
    socket.connect(80, "8.8.8.8", () => {
      const address = socket.address().address;
      finish(address && !address.startsWith("127.") ? address : null);
    });
  });
}

async function main() {
  const args = process.argv.slice(2);
  const isWeb = args.includes("--web");
  const ip = process.env.EXPO_PUBLIC_API_URL || isWeb
    ? null
    : await detectLocalIp();

  if (isWeb && !process.env.EXPO_PUBLIC_API_URL) {
    process.env.EXPO_PUBLIC_API_URL = "http://localhost:3000/api/mobile";
    console.log(`API do backend configurada em ${process.env.EXPO_PUBLIC_API_URL}`);
  } else if (ip) {
    process.env.EXPO_PUBLIC_API_URL = `http://${ip}:3000/api/mobile`;
    console.log(`API do backend configurada em ${process.env.EXPO_PUBLIC_API_URL}`);
  } else if (!process.env.EXPO_PUBLIC_API_URL) {
    const interfaces = Object.values(os.networkInterfaces()).flat();
    const local = interfaces.find(
      (item) => item && item.family === "IPv4" && !item.internal &&
        /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(item.address)
    );
    if (local) {
      process.env.EXPO_PUBLIC_API_URL = `http://${local.address}:3000/api/mobile`;
      console.log(`API do backend configurada em ${process.env.EXPO_PUBLIC_API_URL}`);
    } else {
      console.warn("Não encontrei o IP da rede local. O celular pode não alcançar a API.");
    }
  }

  const expoCli = require.resolve("expo/bin/cli");
  const child = spawn(process.execPath, [expoCli, "start", ...args], {
    cwd: path.resolve(__dirname, ".."),
    env: process.env,
    stdio: "inherit",
  });

  child.on("error", (error) => {
    console.error("Não foi possível iniciar o Expo:", error.message);
    process.exitCode = 1;
  });
  child.on("exit", (code, signal) => {
    if (signal) process.kill(process.pid, signal);
    else process.exitCode = code || 0;
  });
}

main();
