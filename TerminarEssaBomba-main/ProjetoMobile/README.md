# App ReservouLabou

App React Native com Expo. Primeiro rode o backend na pasta principal (`npm start`).

- PC no navegador: rode `npm run web` e abra o endereço local mostrado pelo Expo (normalmente `http://localhost:8081`).
- Celular: rode `npm start -- --tunnel` e leia o QR code no Expo Go. O script detecta o IP local da API.

Para o celular, computador e telefone precisam estar na mesma rede e conseguir se comunicar pela porta TCP 3000. O app web guarda o token no armazenamento local do navegador; Android e iOS continuam usando o armazenamento seguro do dispositivo.
