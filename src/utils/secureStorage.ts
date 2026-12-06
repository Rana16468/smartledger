const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const OBJECT_ID_KEY_PATTERN = /^(?:id|[A-Za-z]+Id|[A-Za-z]+[_-]id)$/;
const STORAGE_VERSION = 1;
const secretKey = import.meta.env.VITE_SECRET_KEY?.trim();

type EncryptedValue = {
  version: number;
  iv: string;
  ciphertext: string;
};

let missingSecretReported = false;

export const isValidMongoObjectId = (value: unknown): value is string =>
  typeof value === "string" && OBJECT_ID_PATTERN.test(value);

const requiresObjectId = (key: string) => OBJECT_ID_KEY_PATTERN.test(key);

const getCrypto = () =>
  typeof globalThis.crypto !== "undefined" ? globalThis.crypto : null;

const getEncryptionKey = async (
  cryptoApi: Crypto,
  secret: string,
): Promise<CryptoKey> => {
  const digest = await cryptoApi.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(secret),
  );
  return cryptoApi.subtle.importKey(
    "raw",
    digest,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
};

const encodeBase64 = (bytes: Uint8Array) => {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
};

const decodeBase64 = (value: string) =>
  Uint8Array.from(atob(value), (character) => character.charCodeAt(0));

const reportMissingSecret = () => {
  if (!missingSecretReported) {
    console.error(
      "Secure storage is unavailable because VITE_SECRET_KEY is not configured.",
    );
    missingSecretReported = true;
  }
};

export const setEncryptedItem = async (
  key: string,
  value: string,
): Promise<boolean> => {
  if (
    typeof window === "undefined" ||
    typeof value !== "string" ||
    !value.trim() ||
    (requiresObjectId(key) && !isValidMongoObjectId(value))
  ) {
    return false;
  }
  if (!secretKey) {
    reportMissingSecret();
    return false;
  }

  try {
    const cryptoApi = getCrypto();
    if (!cryptoApi?.subtle) {
      throw new Error("Web Crypto is unavailable in this browser.");
    }

    const iv = cryptoApi.getRandomValues(new Uint8Array(12));
    const cryptoKey = await getEncryptionKey(cryptoApi, secretKey);
    const ciphertext = await cryptoApi.subtle.encrypt(
      { name: "AES-GCM", iv },
      cryptoKey,
      new TextEncoder().encode(value),
    );
    const encryptedValue: EncryptedValue = {
      version: STORAGE_VERSION,
      iv: encodeBase64(iv),
      ciphertext: encodeBase64(new Uint8Array(ciphertext)),
    };

    window.localStorage.setItem(key, JSON.stringify(encryptedValue));
    return true;
  } catch (error) {
    console.error(`SECURE_STORAGE_SAVE_FAILED: ${key}`, error);
    return false;
  }
};

export const getDecryptedItem = async (
  key: string,
): Promise<string | null> => {
  if (typeof window === "undefined") return null;
  if (!secretKey) {
    reportMissingSecret();
    return null;
  }

  try {
    const storedValue = window.localStorage.getItem(key);
    if (!storedValue) return null;

    const encryptedValue: unknown = JSON.parse(storedValue);
    if (
      typeof encryptedValue !== "object" ||
      encryptedValue === null ||
      !("version" in encryptedValue) ||
      encryptedValue.version !== STORAGE_VERSION ||
      !("iv" in encryptedValue) ||
      typeof encryptedValue.iv !== "string" ||
      !("ciphertext" in encryptedValue) ||
      typeof encryptedValue.ciphertext !== "string"
    ) {
      window.localStorage.removeItem(key);
      return null;
    }

    const cryptoApi = getCrypto();
    if (!cryptoApi?.subtle) {
      throw new Error("Web Crypto is unavailable in this browser.");
    }

    const cryptoKey = await getEncryptionKey(cryptoApi, secretKey);
    const plaintext = await cryptoApi.subtle.decrypt(
      { name: "AES-GCM", iv: decodeBase64(encryptedValue.iv) },
      cryptoKey,
      decodeBase64(encryptedValue.ciphertext),
    );
    const value = new TextDecoder().decode(plaintext);
    if (
      !value.trim() ||
      (requiresObjectId(key) && !isValidMongoObjectId(value))
    ) {
      window.localStorage.removeItem(key);
      return null;
    }

    return value;
  } catch {
    try {
      if (getCrypto()?.subtle) window.localStorage.removeItem(key);
    } catch (error) {
      console.error(`SECURE_STORAGE_REMOVE_FAILED: ${key}`, error);
    }
    return null;
  }
};

export const removeEncryptedItem = (key: string): void => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key);
  } catch (error) {
    console.error(`SECURE_STORAGE_REMOVE_FAILED: ${key}`, error);
  }
};
