// fhe.js
import init, {
  TfheConfigBuilder,
  TfheClientKey,
  FheUint32,
  init_panic_hook,
} from "./tfhe.js";

let clientKey = null;

// --- Helpers: bytes <-> base64 for textarea copy/paste ---

function bytesToBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// --- Init WASM once ---

async function loadWasm() {
  await init();          // loads tfhe_bg.wasm
  init_panic_hook();     // better Rust-side errors
  console.log("TFHE WASM loaded");
}

await loadWasm();

// ----------- GENERATE KEYS -----------

document.getElementById("genKeys").onclick = () => {
  try {
    document.getElementById("keyStatus").innerText = "Generating keys...";

    // Use default config (yes, it's "big", but fine for client-key encryption)
    const config = TfheConfigBuilder.default().build();

    // Generate client key only
    clientKey = TfheClientKey.generate(config);

    document.getElementById("keyStatus").innerText =
      "✅ Client key generated and ready!";
  } catch (e) {
    console.error(e);
    document.getElementById("keyStatus").innerText =
      "❌ Error generating key: " + e;
  }
};

// ----------- ENCRYPT ------------------

document.getElementById("encryptBtn").onclick = () => {
  if (!clientKey) {
    alert("Generate key first!");
    return;
  }

  const raw = document.getElementById("plainInput").value;
  if (raw === "") {
    alert("Enter a number to encrypt");
    return;
  }

  const val = Number(raw);
  if (!Number.isFinite(val) || val < 0 || val > 0xFFFFFFFF) {
    alert("Enter a valid 32-bit unsigned integer (0 to 4294967295)");
    return;
  }

  try {
    // Encrypt directly with client key (no public key needed)
    const ct = FheUint32.encrypt_with_client_key(val, clientKey);

    // Serialize ciphertext to bytes
    const bytes = ct.serialize();

    // Convert to base64 for UI
    const b64 = bytesToBase64(bytes);

    document.getElementById("cipherOut").value = b64;
  } catch (e) {
    console.error(e);
    alert("Encryption error: " + e);
  }
};

// ----------- DECRYPT ------------------

document.getElementById("decryptBtn").onclick = () => {
  if (!clientKey) {
    alert("Generate key first!");
    return;
  }

  const b64 = document.getElementById("cipherIn").value.trim();
  if (!b64) {
    alert("Paste a ciphertext first");
    return;
  }

  try {
    // base64 -> bytes
    const bytes = base64ToBytes(b64);

    // Deserialize to FheUint32 (no public key needed for this variant)
    const ct = FheUint32.deserialize(bytes);

    // Decrypt using client key
    const value = ct.decrypt(clientKey);

    document.getElementById("decOut").innerText =
      "Decrypted value = " + value;
  } catch (e) {
    console.error(e);
    alert("Decryption error (wrong ciphertext / key?): " + e);
  }
};
