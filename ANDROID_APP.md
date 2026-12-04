# SenaiVest — Aplicativo Android Nativo (Capacitor)

O projeto **SenaiVest** agora está configurado como um aplicativo Android nativo usando **Capacitor 7**, pronto para gerar **APK** (instalação direta / testes) e **AAB** (publicação na **Google Play Store**), mantendo 100% compatível o site web em `senaivest.com.br`.

## Identidade do App
- **Nome:** `SenaiVest`
- **Package ID (Application ID):** `br.com.senaivest.app`
- **Versão:** `6.2.0` (`versionCode: 1`)
- **Target SDK:** Android 15 (API 35 — padrão exigido pela Google Play Store)
- **Min SDK:** Android 6.0 (API 23)

## Recursos Nativos Integrados
- **Ícones adaptativos e Splash Screen** gerados com a marca oficial do SenaiVest (`logo.png`).
- **Câmera nativa (QR Code, Código de Barras e Fotos):** permissão `android.permission.CAMERA` configurada (com `android:required="false"` para manter compatibilidade com tablets/Chromebooks).
- **Botão Voltar do Android:** fecha modais/menus abertos primeiro e pede confirmação com toque duplo para sair do app (`android-bridge.js`).
- **Impressão e Salvar em PDF nativos:** relatórios, fichas físicas e etiquetas QR (`window.open` / `window.print`) acionam o gerenciador nativo de impressão/PDF do Android via `MainActivity.java` (`PrintManager`).
- **Barra de status (StatusBar):** estilizada com o azul-marinho oficial (`#0b2341`).

---

## Como Atualizar e Compilar o App

Sempre que você editar `index.html`, `style.css`, `script.js` ou imagens na raiz do repositório:

### 1. Instalar dependências (primeira vez)
```bash
npm install
```

### 2. Sincronizar alterações web com o projeto Android
```bash
npm run cap:sync
```
> Esse comando copia os arquivos web para `www/` (ignorada pelo Git) e sincroniza automaticamente para `android/app/src/main/assets/public/`.

### 3. Gerar APK de teste (instalação direta no celular)
```bash
npm run android:apk
```
O APK será gerado em:
`android/app/build/outputs/apk/debug/app-debug.apk`

### 4. Abrir no Android Studio (opcional)
```bash
npm run android:open
```

---

## Como Assinar e Publicar na Google Play Store (AAB)

A Google Play Store exige um arquivo **Android App Bundle (`.aab`)** assinado digitalmente com sua chave de upload (*keystore*).

### Passo 1 — Gerar sua Keystore (apenas uma vez)
> ⚠️ **Guarde o arquivo `.jks` e as senhas em local seguro (nuvem/cofre).** Se perdê-lo, não será possível atualizar o mesmo app na Play Store. Nunca envie o `.jks` ou `keystore.properties` para o Git (ambos já estão no `.gitignore`).

```bash
keytool -genkey -v -keystore senaivest-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias senaivest
```

### Passo 2 — Configurar `android/keystore.properties`
Copie o modelo `android/keystore.properties.example` para `android/keystore.properties` e preencha suas senhas:
```properties
storeFile=../senaivest-release.jks
storePassword=SUA_SENHA_DA_KEYSTORE
keyAlias=senaivest
keyPassword=SUA_SENHA_DA_CHAVE
```

### Passo 3 — Gerar o pacote oficial `.aab` para a Play Store
```bash
npm run android:bundle
```
O arquivo pronto para upload no **Google Play Console** será gerado em:
`android/app/build/outputs/bundle/release/app-release.aab`

> A cada nova versão publicada na Play Store, incremente `versionCode` (ex.: `1` → `2`) e `versionName` (ex.: `"6.2.0"` → `"6.3.0"`) em `android/app/build.gradle`.

### Checklist Rápido para o Google Play Console
1. **Política de Privacidade:** informar uma URL pública (ex.: página/seção de privacidade em `https://senaivest.com.br`).
2. **Segurança dos Dados (Data Safety):** declarar uso de Firebase (autenticação e banco de dados na nuvem) e uso da câmera exclusivamente para leitura de QR Code/código de barras e registro fotográfico de ocorrências/materiais.
3. **Gráficos da Loja:** ícone 512×512 PNG, banner de destaque 1024×500 e capturas de tela do app em celular.

---

## Notificação de Download no Site (`app-download.js`)

O site web exibe automaticamente uma **notificação flutuante discreta** e um botão **App Android** no cabeçalho para os usuários baixarem o aplicativo no celular (e se ocultam automaticamente quando abertos dentro do próprio app Android).

- **Download direto do APK:** ao executar `npm run android:apk` (ou `npm run android:apk:release`), o arquivo compilado é copiado automaticamente para `downloads/SenaiVest.apk`.
- **Trocar para a Google Play Store:** assim que o app for aprovado na loja, abra `app-download.js` e preencha `playStoreUrl`:
  ```js
  playStoreUrl: 'https://play.google.com/store/apps/details?id=br.com.senaivest.app'
  ```
  Os botões e o QR Code da notificação passarão automaticamente a apontar para a Google Play Store.

